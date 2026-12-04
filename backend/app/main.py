import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app import profiles

app = FastAPI(title="BeaverLink API")
app.include_router(profiles.router)

# The frontend runs on its own origin, so the browser needs CORS to call the API.
if frontend_url := os.environ.get("FRONTEND_URL"):
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[frontend_url.rstrip("/")],
        allow_methods=["GET", "PUT"],
        allow_headers=["Authorization", "Content-Type"],
    )


@app.get("/health")
def health():
    return {"status": "ok"}
