from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.app.routers.api import router

app = FastAPI(title="KrishiRakshak API", version="0.1.0", description="Farm soil, climate, and crop recommendation API.")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[],
    allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1)(:\d+)?$",
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)
app.include_router(router)
