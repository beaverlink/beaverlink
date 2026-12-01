from datetime import date, datetime
from typing import Annotated, Literal

import psycopg
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.exceptions import RequestValidationError
from pydantic import AfterValidator, BaseModel, Field, StringConstraints

from app.auth import get_current_user_id
from app.db import get_connection


def reject_null_characters(text: str) -> str:
    # Postgres can't store NUL, so reject it here as a 422 instead of failing on save.
    if "\x00" in text:
        raise ValueError("must not contain null characters")
    return text


StudentYear = Literal[
    "First year",
    "Second year",
    "Third year",
    "Fourth year",
    "Fifth year or later",
    "Graduate student",
]
ShortText = Annotated[
    str,
    StringConstraints(strip_whitespace=True, max_length=100),
    AfterValidator(reject_null_characters),
]
Goal = Annotated[
    str,
    StringConstraints(strip_whitespace=True, min_length=1, max_length=100),
    AfterValidator(reject_null_characters),
]
LongText = Annotated[
    str,
    StringConstraints(strip_whitespace=True, max_length=1000),
    AfterValidator(reject_null_characters),
]


class ProfileIn(BaseModel):
    profile_type: Literal["student", "alumnus"]
    student_year: StudentYear | None = None
    graduation_year: int | None = None
    major: ShortText = ""
    industry: ShortText = ""
    job_title: ShortText = ""
    goals: list[Goal] = Field(min_length=1, max_length=10)
    goal_details: LongText = ""


def check_fields_for_type(profile: ProfileIn) -> ProfileIn:
    """Checks the fields each profile type needs, then clears the other type's fields.

    Reports every problem at once, each under its own field, so the form can mark them.
    """
    errors = []

    def add_error(field: str, message: str) -> None:
        errors.append(
            {
                "type": "value_error",
                "loc": ("body", field),
                "msg": message,
                "input": getattr(profile, field),
            }
        )

    if profile.profile_type == "student":
        if profile.student_year is None:
            add_error("student_year", "Required for students")
        if not profile.major:
            add_error("major", "Required for students")
        cleared = {"graduation_year": None, "industry": "", "job_title": ""}
    else:
        year = profile.graduation_year
        if year is None:
            add_error("graduation_year", "Required for alumni")
        elif not 1900 <= year <= date.today().year:
            add_error("graduation_year", "Must be a four-digit year, not in the future")
        if not profile.industry:
            add_error("industry", "Required for alumni")
        cleared = {"student_year": None}

    if errors:
        raise RequestValidationError(errors)
    return profile.model_copy(update=cleared)


class ProfileOut(BaseModel):
    profile_type: Literal["student", "alumnus"]
    student_year: str | None
    graduation_year: int | None
    major: str
    industry: str
    job_title: str
    goals: list[str]
    goal_details: str
    updated_at: datetime


UserId = Annotated[str, Depends(get_current_user_id)]
Connection = Annotated[psycopg.Connection, Depends(get_connection)]

router = APIRouter(prefix="/profiles", tags=["profiles"])


@router.get("/me", response_model=ProfileOut)
def read_my_profile(user_id: UserId, conn: Connection):
    row = conn.execute(
        """
        select profile_type, student_year, graduation_year, major, industry,
               job_title, goals, goal_details, updated_at
        from profiles
        where user_id = %s
        """,
        (user_id,),
    ).fetchone()
    if row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Profile not found"
        )
    return row


@router.put("/me", response_model=ProfileOut)
def save_my_profile(profile: ProfileIn, user_id: UserId, conn: Connection):
    profile = check_fields_for_type(profile)
    row = conn.execute(
        """
        insert into profiles (user_id, profile_type, student_year, graduation_year,
                              major, industry, job_title, goals, goal_details)
        values (%(user_id)s, %(profile_type)s, %(student_year)s, %(graduation_year)s,
                %(major)s, %(industry)s, %(job_title)s, %(goals)s, %(goal_details)s)
        on conflict (user_id) do update set
            profile_type = excluded.profile_type,
            student_year = excluded.student_year,
            graduation_year = excluded.graduation_year,
            major = excluded.major,
            industry = excluded.industry,
            job_title = excluded.job_title,
            goals = excluded.goals,
            goal_details = excluded.goal_details,
            updated_at = now()
        returning profile_type, student_year, graduation_year, major, industry,
                  job_title, goals, goal_details, updated_at
        """,
        {"user_id": user_id, **profile.model_dump()},
    ).fetchone()
    conn.commit()
    return row
