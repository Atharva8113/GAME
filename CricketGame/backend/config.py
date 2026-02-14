"""
Configuration — Central settings for the backend.
"""
import os
import secrets

# Why: fixed default so tokens survive server restarts. In production use env var.
SECRET_KEY = os.getenv("SECRET_KEY", "nagarkot-cricket-dev-key-2026")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24  # 24 hours

DATABASE_URL = "sqlite:///./cricket.db"

# Server
HOST = "0.0.0.0"
PORT = 8000
