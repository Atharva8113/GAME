"""
ORM Models — Player and per-format statistics.
"""
from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey, func
from sqlalchemy.orm import relationship
from backend.database import Base


class Player(Base):
    __tablename__ = "players"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(50), unique=True, nullable=False, index=True)
    password_hash = Column(String(128), nullable=False)
    created_at = Column(DateTime, server_default=func.now())

    format_stats = relationship("FormatStats", back_populates="player", cascade="all, delete-orphan")


class FormatStats(Base):
    """
    Per-format statistics.  One row per (player_id, format) combination.
    Formats: '1v1', 'tournament', '2v2'
    """
    __tablename__ = "format_stats"

    id = Column(Integer, primary_key=True, index=True)
    player_id = Column(Integer, ForeignKey("players.id"), nullable=False)
    format = Column(String(20), nullable=False)  # '1v1' | 'tournament' | '2v2'

    # Match record
    matches_played = Column(Integer, default=0)
    matches_won = Column(Integer, default=0)

    # Batting
    total_runs = Column(Integer, default=0)
    total_balls_faced = Column(Integer, default=0)
    highest_score = Column(Integer, default=0)
    fours = Column(Integer, default=0)
    sixes = Column(Integer, default=0)
    fifties = Column(Integer, default=0)
    hundreds = Column(Integer, default=0)
    innings_batted = Column(Integer, default=0)

    # Bowling
    wickets_taken = Column(Integer, default=0)
    best_bowling_wickets = Column(Integer, default=0)
    best_bowling_runs = Column(Integer, default=999)
    runs_conceded = Column(Integer, default=0)
    overs_bowled = Column(Float, default=0.0)
    innings_bowled = Column(Integer, default=0)

    # Tournament specific
    tournaments_played = Column(Integer, default=0)
    tournaments_won = Column(Integer, default=0)

    player = relationship("Player", back_populates="format_stats")

    @property
    def avg_runs(self) -> float:
        """Batting average = total runs / innings batted."""
        return round(self.total_runs / self.innings_batted, 2) if self.innings_batted > 0 else 0.0

    @property
    def avg_strike_rate(self) -> float:
        """Average SR = (total runs / total balls) * 100."""
        return round((self.total_runs / self.total_balls_faced) * 100, 2) if self.total_balls_faced > 0 else 0.0

    @property
    def bowling_average(self) -> float:
        return round(self.runs_conceded / self.wickets_taken, 2) if self.wickets_taken > 0 else 0.0

    def to_dict(self) -> dict:
        return {
            "format": self.format,
            "matches_played": self.matches_played,
            "matches_won": self.matches_won,
            "total_runs": self.total_runs,
            "total_balls_faced": self.total_balls_faced,
            "avg_runs": self.avg_runs,
            "avg_strike_rate": self.avg_strike_rate,
            "highest_score": self.highest_score,
            "fours": self.fours,
            "sixes": self.sixes,
            "fifties": self.fifties,
            "hundreds": self.hundreds,
            "wickets_taken": self.wickets_taken,
            "best_bowling": f"{self.best_bowling_wickets}/{self.best_bowling_runs}"
                            if self.best_bowling_wickets > 0 else "0/0",
            "bowling_average": self.bowling_average,
            "tournaments_played": self.tournaments_played,
            "tournaments_won": self.tournaments_won,
        }
