"""
Auth — Password hashing and JWT token utilities.
"""
from datetime import datetime, timedelta, timezone
from typing import Optional

import bcrypt
from jose import jwt, JWTError
from sqlalchemy.orm import Session

from backend.config import SECRET_KEY, ALGORITHM, ACCESS_TOKEN_EXPIRE_MINUTES
from backend.models import Player, FormatStats

FORMATS = ["1v1", "tournament", "2v2"]


def hash_password(password: str) -> str:
    """Hash password using bcrypt directly (passlib has bcrypt 5.x compat issues)."""
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(plain: str, hashed: str) -> bool:
    return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))


def create_token(username: str) -> str:
    expire = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    return jwt.encode({"sub": username, "exp": expire}, SECRET_KEY, algorithm=ALGORITHM)


def decode_token(token: str) -> Optional[str]:
    """Returns username or None if invalid."""
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        return payload.get("sub")
    except JWTError:
        return None


def register_player(db: Session, username: str, password: str) -> tuple[bool, str]:
    if db.query(Player).filter(Player.username == username).first():
        return False, "Username already exists."
    player = Player(username=username, password_hash=hash_password(password))
    db.add(player)
    db.flush()
    # Create format stats rows
    for fmt in FORMATS:
        db.add(FormatStats(player_id=player.id, format=fmt))
    db.commit()
    return True, "Registration successful."


def login_player(db: Session, username: str, password: str) -> tuple[bool, str, Optional[str]]:
    """Returns (ok, message, token_or_none)."""
    player = db.query(Player).filter(Player.username == username).first()
    if not player:
        return False, "User not found.", None
    if not verify_password(password, player.password_hash):
        return False, "Incorrect password.", None
    token = create_token(username)
    return True, "Login successful.", token


def get_player_stats(db: Session, username: str) -> dict:
    """Return all per-format stats for a player."""
    player = db.query(Player).filter(Player.username == username).first()
    if not player:
        return {}
    result = {"username": username}
    for fs in player.format_stats:
        result[fs.format] = fs.to_dict()
    return result


def update_player_stats(db: Session, username: str, game_format: str,
                        batting_data: Optional[dict] = None,
                        bowling_data: Optional[dict] = None,
                        won: bool = False) -> None:
    """Update a player's stats after a match."""
    player = db.query(Player).filter(Player.username == username).first()
    if not player:
        return

    fs = db.query(FormatStats).filter(
        FormatStats.player_id == player.id,
        FormatStats.format == game_format
    ).first()
    if not fs:
        return

    fs.matches_played += 1
    if won:
        fs.matches_won += 1

    if batting_data:
        runs = batting_data.get("runs", 0)
        balls = batting_data.get("balls", 0)
        fs.total_runs += runs
        fs.total_balls_faced += balls
        fs.fours += batting_data.get("fours", 0)
        fs.sixes += batting_data.get("sixes", 0)
        fs.innings_batted += 1
        if runs > fs.highest_score:
            fs.highest_score = runs
        if runs >= 100:
            fs.hundreds += 1
        elif runs >= 50:
            fs.fifties += 1

    if bowling_data:
        wkts = bowling_data.get("wickets", 0)
        runs_c = bowling_data.get("runs_conceded", 0)
        fs.wickets_taken += wkts
        fs.runs_conceded += runs_c
        fs.overs_bowled += bowling_data.get("overs", 0)
        fs.innings_bowled += 1
        # Best bowling: more wickets better, then fewer runs better
        if wkts > fs.best_bowling_wickets or (wkts == fs.best_bowling_wickets and runs_c < fs.best_bowling_runs):
            fs.best_bowling_wickets = wkts
            fs.best_bowling_runs = runs_c

    db.commit()
