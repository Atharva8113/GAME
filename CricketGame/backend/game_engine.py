"""
Game Engine — Core match logic: ball resolution, overs, innings, scorecard.
This module is pure logic with no networking or GUI code.
"""

import random
from typing import Optional, Dict, List, Any


class BattingCard:
    """Per-player batting stats for one innings."""
    def __init__(self, player_name: str):
        self.name = player_name
        self.runs = 0
        self.balls = 0
        self.fours = 0
        self.sixes = 0
        self.dismissal = "not out"
        self.is_out = False

    @property
    def strike_rate(self) -> float:
        return (self.runs / self.balls * 100) if self.balls > 0 else 0.0

    def to_dict(self) -> dict:
        return {
            "name": self.name, "runs": self.runs, "balls": self.balls,
            "fours": self.fours, "sixes": self.sixes,
            "sr": round(self.strike_rate, 1), "dismissal": self.dismissal,
            "is_out": self.is_out,
        }


class BowlingCard:
    """Per-player bowling stats for one innings."""
    def __init__(self, player_name: str):
        self.name = player_name
        self.overs_completed = 0
        self.balls_bowled_in_over = 0
        self.runs_conceded = 0
        self.wickets = 0

    @property
    def total_balls(self) -> int:
        return self.overs_completed * 6 + self.balls_bowled_in_over

    @property
    def overs_display(self) -> str:
        if self.balls_bowled_in_over == 0:
            return str(self.overs_completed)
        return f"{self.overs_completed}.{self.balls_bowled_in_over}"

    @property
    def economy(self) -> float:
        total_overs = self.overs_completed + self.balls_bowled_in_over / 6
        return (self.runs_conceded / total_overs) if total_overs > 0 else 0.0

    def to_dict(self) -> dict:
        return {
            "name": self.name, "overs": self.overs_display,
            "runs": self.runs_conceded, "wickets": self.wickets,
            "econ": round(self.economy, 1),
        }


class Innings:
    """Represents one innings of a match."""
    def __init__(self, batting_side: List[str], bowling_side: List[str],
                 total_overs: int, total_wickets: int, target: Optional[int] = None):
        self.batting_side = batting_side    # player names
        self.bowling_side = bowling_side
        self.total_overs = total_overs
        self.total_wickets = total_wickets
        self.target = target  # None for 1st innings

        # Batting state
        self.batting_cards: Dict[str, BattingCard] = {
            name: BattingCard(name) for name in batting_side
        }
        self.striker_idx = 0
        self.non_striker_idx = 1 if len(batting_side) > 1 else None
        self.wickets_fallen = 0

        # Bowling state
        self.bowling_cards: Dict[str, BowlingCard] = {
            name: BowlingCard(name) for name in bowling_side
        }
        self.current_bowler_idx = 0

        # Over tracking
        self.overs_completed = 0
        self.balls_in_over = 0
        self.total_runs = 0

        # Ball-by-ball commentary
        self.ball_log: List[dict] = []
        self.is_complete = False

    @property
    def striker(self) -> str:
        return self.batting_side[self.striker_idx]

    @property
    def non_striker(self) -> Optional[str]:
        if self.non_striker_idx is not None:
            return self.batting_side[self.non_striker_idx]
        return None

    @property
    def current_bowler(self) -> str:
        return self.bowling_side[self.current_bowler_idx]

    @property
    def overs_display(self) -> str:
        if self.balls_in_over == 0:
            return str(self.overs_completed)
        return f"{self.overs_completed}.{self.balls_in_over}"

    def resolve_ball(self, bat_move: int, bowl_move: int) -> dict:
        """
        Core mechanic: compare bat_move and bowl_move.
        Returns a dict describing the ball outcome.
        """
        if self.is_complete:
            return {"error": "Innings is already complete"}

        result = {
            "ball_num": self.overs_completed * 6 + self.balls_in_over + 1,
            "over_display": f"{self.overs_completed}.{self.balls_in_over + 1}",
            "striker": self.striker,
            "bowler": self.current_bowler,
            "bat_move": bat_move,
            "bowl_move": bowl_move,
            "runs": 0,
            "is_out": False,
            "is_four": False,
            "is_six": False,
            "innings_runs": 0,
            "innings_wickets": 0,
            "innings_overs": "",
            "over_complete": False,
            "innings_complete": False,
            "target_chased": False,
        }

        bat_card = self.batting_cards[self.striker]
        bowl_card = self.bowling_cards[self.current_bowler]

        bat_card.balls += 1
        bowl_card.balls_bowled_in_over += 1
        self.balls_in_over += 1

        if bat_move == bowl_move:
            # WICKET
            result["is_out"] = True
            result["runs"] = 0
            bat_card.is_out = True
            bat_card.dismissal = f"b {self.current_bowler}"
            bowl_card.wickets += 1
            self.wickets_fallen += 1
            self._handle_wicket_fall()
        else:
            # RUNS scored = batsman's number
            runs = bat_move
            result["runs"] = runs
            bat_card.runs += runs
            bowl_card.runs_conceded += runs
            self.total_runs += runs

            if runs == 4:
                result["is_four"] = True
                bat_card.fours += 1
            elif runs == 6:
                result["is_six"] = True
                bat_card.sixes += 1

            # Strike rotation: only on 1 and 3
            if runs in (1, 3):
                self._rotate_strike()

        # Check over completion
        if self.balls_in_over >= 6:
            result["over_complete"] = True
            self.overs_completed += 1
            self.balls_in_over = 0
            bowl_card.overs_completed += 1
            bowl_card.balls_bowled_in_over = 0
            # Rotate strike at end of over
            self._rotate_strike()
            # Change bowler
            self._next_bowler()

        # Update result with current state
        result["innings_runs"] = self.total_runs
        result["innings_wickets"] = self.wickets_fallen
        result["innings_overs"] = self.overs_display

        # Check if innings complete
        if self._check_innings_complete():
            result["innings_complete"] = True
            self.is_complete = True
            if self.target and self.total_runs >= self.target:
                result["target_chased"] = True

        self.ball_log.append(result)
        return result

    def _handle_wicket_fall(self) -> None:
        """After a wicket, bring in next batsman or mark solo."""
        # Find next available batsman
        available = [
            i for i, name in enumerate(self.batting_side)
            if not self.batting_cards[name].is_out
            and i != self.striker_idx
            and (self.non_striker_idx is None or i != self.non_striker_idx)
        ]

        if self.wickets_fallen >= self.total_wickets:
            # All out
            return

        if not available and self.non_striker_idx is not None:
            # No new batsman — move non-striker to striker
            self.striker_idx = self.non_striker_idx
            self.non_striker_idx = None
        elif available:
            self.striker_idx = available[0]
        # else: solo batsman got out — innings will end via wicket check

    def _rotate_strike(self) -> None:
        if self.non_striker_idx is not None:
            self.striker_idx, self.non_striker_idx = self.non_striker_idx, self.striker_idx

    def _next_bowler(self) -> None:
        if len(self.bowling_side) > 1:
            self.current_bowler_idx = (self.current_bowler_idx + 1) % len(self.bowling_side)

    def _check_innings_complete(self) -> bool:
        if self.wickets_fallen >= self.total_wickets:
            return True
        if self.overs_completed >= self.total_overs and self.balls_in_over == 0:
            return True
        if self.target and self.total_runs >= self.target:
            return True
        return False

    def get_scorecard(self) -> dict:
        return {
            "batting": [self.batting_cards[n].to_dict() for n in self.batting_side],
            "bowling": [self.bowling_cards[n].to_dict() for n in self.bowling_side],
            "total_runs": self.total_runs,
            "wickets": self.wickets_fallen,
            "overs": self.overs_display,
            "target": self.target,
        }


class Match:
    """Full match container: toss, 2 innings, result."""
    def __init__(self, match_id: str, mode: str,
                 side_a: List[str], side_b: List[str],
                 total_overs: int, total_wickets: int):
        self.id = match_id
        self.mode = mode
        self.side_a = side_a  # List of player names
        self.side_b = side_b
        self.total_overs = total_overs
        self.total_wickets = total_wickets

        # Toss
        self.toss_caller: Optional[str] = None
        self.toss_winner: Optional[str] = None
        self.toss_choice: Optional[str] = None  # "bat" or "bowl"

        # Determine who bats first (set after toss)
        self.batting_first: Optional[List[str]] = None
        self.bowling_first: Optional[List[str]] = None

        # Innings
        self.innings_1: Optional[Innings] = None
        self.innings_2: Optional[Innings] = None
        self.current_innings: int = 0  # 0 = pre-match, 1, 2

        # Result
        self.winner: Optional[str] = None  # side label or "TIE"
        self.result_text = ""
        self.is_finished = False

    def do_toss(self) -> dict:
        """Randomly pick a caller, flip the coin."""
        all_players = self.side_a + self.side_b
        self.toss_caller = random.choice(all_players)
        return {"caller": self.toss_caller}

    def resolve_toss(self, call: str) -> dict:
        """Flip coin, determine winner."""
        coin = random.choice(["heads", "tails"])
        won = (call == coin)
        self.toss_winner = self.toss_caller if won else self._other_side_player(self.toss_caller)
        return {
            "coin": coin, "call": call, "won": won,
            "winner": self.toss_winner,
        }

    def apply_toss_choice(self, choice: str) -> None:
        """Winner chose to bat or bowl first."""
        self.toss_choice = choice
        winner_side = self.side_a if self.toss_winner in self.side_a else self.side_b
        loser_side = self.side_b if winner_side == self.side_a else self.side_a

        if choice == "bat":
            self.batting_first = winner_side
            self.bowling_first = loser_side
        else:
            self.batting_first = loser_side
            self.bowling_first = winner_side

    def start_innings_1(self) -> None:
        self.current_innings = 1
        self.innings_1 = Innings(
            batting_side=self.batting_first,
            bowling_side=self.bowling_first,
            total_overs=self.total_overs,
            total_wickets=self.total_wickets,
        )

    def start_innings_2(self) -> None:
        self.current_innings = 2
        target = self.innings_1.total_runs + 1
        self.innings_2 = Innings(
            batting_side=self.bowling_first,
            bowling_side=self.batting_first,
            total_overs=self.total_overs,
            total_wickets=self.total_wickets,
            target=target,
        )

    @property
    def active_innings(self) -> Optional[Innings]:
        if self.current_innings == 1:
            return self.innings_1
        elif self.current_innings == 2:
            return self.innings_2
        return None

    def determine_result(self) -> dict:
        """Called after innings 2 ends. Computes winner and result text."""
        s1 = self.innings_1.total_runs
        s2 = self.innings_2.total_runs
        bat_first_label = ", ".join(self.batting_first)
        bat_second_label = ", ".join(self.bowling_first)

        if s2 > s1:
            remaining_wickets = self.total_wickets - self.innings_2.wickets_fallen
            self.winner = bat_second_label
            self.result_text = f"{bat_second_label} won by {remaining_wickets} wicket(s)"
        elif s1 > s2:
            margin = s1 - s2
            self.winner = bat_first_label
            self.result_text = f"{bat_first_label} won by {margin} run(s)"
        else:
            self.winner = "TIE"
            self.result_text = "Match Tied!"

        self.is_finished = True
        return {
            "winner": self.winner,
            "result_text": self.result_text,
            "scorecard_1": self.innings_1.get_scorecard(),
            "scorecard_2": self.innings_2.get_scorecard(),
        }

    def get_nrr_data(self) -> dict:
        """Return data needed for Net Run Rate calculation."""
        return {
            "runs_scored_1": self.innings_1.total_runs if self.innings_1 else 0,
            "overs_faced_1": self.innings_1.overs_completed + self.innings_1.balls_in_over / 6 if self.innings_1 else 0,
            "runs_scored_2": self.innings_2.total_runs if self.innings_2 else 0,
            "overs_faced_2": self.innings_2.overs_completed + self.innings_2.balls_in_over / 6 if self.innings_2 else 0,
        }

    def _other_side_player(self, player: str) -> str:
        """Return a player from the other side."""
        if player in self.side_a:
            return self.side_b[0]
        return self.side_a[0]
