"""
WebSocket Manager — Room lifecycle, real-time game state, toss, and match coordination.
"""
import random
import uuid
import string
import asyncio
from typing import Dict, Optional, List, Any

from fastapi import WebSocket
from backend.game_engine import Match
from backend.tournament import Tournament
from backend.database import SessionLocal
from backend.auth import update_player_stats, decode_token


def _gen_room_code() -> str:
    return "".join(random.choices(string.ascii_uppercase + string.digits, k=6))


class PlayerConn:
    """A single authenticated WebSocket connection."""
    def __init__(self, ws: WebSocket, username: str):
        self.ws = ws
        self.username = username
        self.team: Optional[str] = None
        self.is_captain = False


class Room:
    """A game room with lobby, settings, and active match state."""
    def __init__(self, code: str, host: str):
        self.code = code
        self.host = host
        self.players: Dict[str, PlayerConn] = {}  # username -> conn

        # Settings
        self.mode = "1v1"
        self.overs = 2
        self.wickets = 1

        # Teams (2v2)
        self.teams: Dict[str, List[str]] = {"A": [], "B": []}
        self.team_names: Dict[str, str] = {"A": "Team A", "B": "Team B"}
        self.captains: Dict[str, Optional[str]] = {"A": None, "B": None}

        # Match
        self.match: Optional[Match] = None
        self.pending_moves: Dict[str, int] = {}  # "bat"|"bowl" -> move
        self.toss_state: Dict[str, Any] = {}

        # Tournament
        self.tournament: Optional[Tournament] = None

    @property
    def player_list(self) -> List[dict]:
        return [
            {
                "username": p.username,
                "team": p.team,
                "is_captain": p.is_captain,
                "in_match": self.match is not None and not self.match.is_finished,
            }
            for p in self.players.values()
        ]


class RoomManager:
    """Manages all active rooms."""
    def __init__(self):
        self.rooms: Dict[str, Room] = {}

    def create_room(self, host: str) -> str:
        code = _gen_room_code()
        while code in self.rooms:
            code = _gen_room_code()
        self.rooms[code] = Room(code, host)
        return code

    def get_room(self, code: str) -> Optional[Room]:
        return self.rooms.get(code)

    def delete_room(self, code: str) -> None:
        self.rooms.pop(code, None)

    # ── WebSocket Helpers ──
    async def send(self, player: PlayerConn, msg: dict) -> None:
        try:
            await player.ws.send_json(msg)
        except Exception:
            pass

    async def broadcast(self, room: Room, msg: dict, exclude: Optional[str] = None) -> None:
        for username, p in room.players.items():
            if username != exclude:
                await self.send(p, msg)

    async def broadcast_lobby(self, room: Room) -> None:
        await self.broadcast(room, {
            "type": "LOBBY_UPDATE",
            "players": room.player_list,
            "host": room.host,
            "mode": room.mode,
            "overs": room.overs,
            "wickets": room.wickets,
            "teams": room.teams,
            "team_names": room.team_names,
            "captains": room.captains,
            "room_code": room.code,
        })

    # ── Message Dispatcher ──
    async def handle_message(self, room: Room, player: PlayerConn, msg: dict) -> None:
        action = msg.get("action", "")

        if action == "CONFIGURE":
            await self._configure(room, player, msg)
        elif action == "START_MATCH":
            await self._start_match(room, player)
        elif action == "START_TOURNAMENT":
            await self._start_tournament(room, player)
        elif action == "TOSS_CALL":
            await self._toss_call(room, player, msg)
        elif action == "TOSS_CHOICE":
            await self._toss_choice(room, player, msg)
        elif action == "GAME_MOVE":
            await self._game_move(room, player, msg)
        elif action == "ASSIGN_TEAM":
            await self._assign_team(room, player, msg)
        elif action == "SET_TEAM_NAME":
            await self._set_team_name(room, player, msg)
        elif action == "SET_CAPTAIN":
            await self._set_captain(room, player, msg)

    # ── Settings ──
    async def _configure(self, room: Room, player: PlayerConn, msg: dict) -> None:
        if player.username != room.host:
            return
        room.mode = msg.get("mode", room.mode)
        room.overs = msg.get("overs", room.overs)
        room.wickets = msg.get("wickets", room.wickets)
        await self.broadcast_lobby(room)

    async def _assign_team(self, room: Room, player: PlayerConn, msg: dict) -> None:
        if player.username != room.host:
            return
        target = msg.get("player")
        team = msg.get("team")
        if team not in ("A", "B") or not target:
            return
        for t in room.teams.values():
            if target in t:
                t.remove(target)
        room.teams[team].append(target)
        if target in room.players:
            room.players[target].team = team
        await self.broadcast_lobby(room)

    async def _set_team_name(self, room: Room, player: PlayerConn, msg: dict) -> None:
        team = msg.get("team")
        name = msg.get("name", "")
        if player.username == room.captains.get(team) or player.username == room.host:
            room.team_names[team] = name
            await self.broadcast_lobby(room)

    async def _set_captain(self, room: Room, player: PlayerConn, msg: dict) -> None:
        if player.username != room.host:
            return
        team = msg.get("team")
        captain = msg.get("captain")
        if team in ("A", "B") and captain in room.teams.get(team, []):
            room.captains[team] = captain
            if captain in room.players:
                room.players[captain].is_captain = True
            await self.broadcast_lobby(room)

    # ── Match Start ──
    async def _start_match(self, room: Room, player: PlayerConn) -> None:
        if player.username != room.host:
            return
        if room.mode == "2v2":
            if len(room.teams.get("A", [])) != 2 or len(room.teams.get("B", [])) != 2:
                await self.send(player, {"type": "ERROR", "msg": "Need 2 players per team."})
                return
            side_a = list(room.teams["A"])
            side_b = list(room.teams["B"])
        else:
            usernames = [p.username for p in room.players.values()]
            if len(usernames) < 2:
                await self.send(player, {"type": "ERROR", "msg": "Need at least 2 players."})
                return
            side_a = [usernames[0]]
            side_b = [usernames[1]]

        match_id = str(uuid.uuid4())[:8]
        room.match = Match(
            match_id=match_id, mode=room.mode,
            side_a=side_a, side_b=side_b,
            total_overs=room.overs, total_wickets=room.wickets,
        )
        room.pending_moves = {}
        await self._initiate_toss(room)

    # ── Toss ──
    async def _initiate_toss(self, room: Room) -> None:
        match = room.match
        toss_info = match.do_toss()
        caller = toss_info["caller"]
        room.toss_state = {"caller": caller, "phase": "calling"}

        for username, p in room.players.items():
            if username == caller:
                await self.send(p, {"type": "TOSS_CALLER", "caller": caller})
            else:
                await self.send(p, {"type": "TOSS_WAITING", "caller": caller})

    async def _toss_call(self, room: Room, player: PlayerConn, msg: dict) -> None:
        match = room.match
        toss = room.toss_state
        if not match or player.username != toss.get("caller"):
            return

        call = msg.get("call", "heads")
        result = match.resolve_toss(call)
        toss["phase"] = "choosing"

        await self.broadcast(room, {
            "type": "TOSS_RESULT",
            "caller": toss["caller"], "call": call,
            "coin": result["coin"], "winner": result["winner"],
        })

        winner_conn = room.players.get(result["winner"])
        if winner_conn:
            await self.send(winner_conn, {"type": "TOSS_CHOOSE"})

    async def _toss_choice(self, room: Room, player: PlayerConn, msg: dict) -> None:
        match = room.match
        if not match or player.username != match.toss_winner:
            return

        choice = msg.get("choice", "bat")
        match.apply_toss_choice(choice)

        await self.broadcast(room, {
            "type": "TOSS_DECISION",
            "winner": match.toss_winner, "choice": choice,
            "batting_first": match.batting_first,
            "bowling_first": match.bowling_first,
        })

        match.start_innings_1()
        await asyncio.sleep(2)  # Brief pause for UI
        await self._send_match_state(room)

    # ── Game Move ──
    async def _game_move(self, room: Room, player: PlayerConn, msg: dict) -> None:
        match = room.match
        if not match or match.is_finished:
            return
        innings = match.active_innings
        if not innings:
            return

        move = msg.get("move")
        if not isinstance(move, int) or move < 1 or move > 6:
            return

        is_batting = player.username in innings.batting_side
        is_bowling = player.username in innings.bowling_side
        pending = room.pending_moves

        if is_batting and player.username == innings.striker and "bat" not in pending:
            pending["bat"] = move
        elif is_bowling and player.username == innings.current_bowler and "bowl" not in pending:
            pending["bowl"] = move
        elif match.mode == "1v1":
            if is_batting and "bat" not in pending:
                pending["bat"] = move
            elif is_bowling and "bowl" not in pending:
                pending["bowl"] = move

        if "bat" in pending and "bowl" in pending:
            result = innings.resolve_ball(pending["bat"], pending["bowl"])
            room.pending_moves = {}

            await self.broadcast(room, {"type": "BALL_RESULT", **result})

            if result.get("innings_complete"):
                if match.current_innings == 1:
                    scorecard = innings.get_scorecard()
                    target = innings.total_runs + 1
                    await self.broadcast(room, {
                        "type": "INNINGS_BREAK",
                        "scorecard": scorecard, "target": target,
                    })
                    match.start_innings_2()
                    await asyncio.sleep(2)
                    await self._send_match_state(room)
                else:
                    final = match.determine_result()
                    await self.broadcast(room, {"type": "MATCH_OVER", **final})
                    self._save_match_stats(room, match)
                    room.match = None
                    room.pending_moves = {}

                    # Tournament progression
                    if room.tournament:
                        await asyncio.sleep(3)
                        await self._advance_tournament(room, match)
                    else:
                        await self.broadcast_lobby(room)
            else:
                await self._send_match_state(room)

    async def _send_match_state(self, room: Room) -> None:
        match = room.match
        if not match:
            return
        innings = match.active_innings
        if not innings:
            return

        base_state = {
            "type": "MATCH_STATE",
            "mode": match.mode,
            "innings": match.current_innings,
            "batting_side": innings.batting_side,
            "bowling_side": innings.bowling_side,
            "striker": innings.striker,
            "non_striker": innings.non_striker,
            "bowler": innings.current_bowler,
            "total_runs": innings.total_runs,
            "wickets": innings.wickets_fallen,
            "overs": innings.overs_display,
            "total_overs": innings.total_overs,
            "target": innings.target,
            "batting_card": [innings.batting_cards[n].to_dict() for n in innings.batting_side],
            "bowling_card": [innings.bowling_cards[n].to_dict() for n in innings.bowling_side],
        }

        for username, p in room.players.items():
            state = dict(base_state)
            if username == innings.striker:
                state["my_role"] = "BATTING"
            elif username == innings.current_bowler:
                state["my_role"] = "BOWLING"
            elif username in innings.batting_side:
                state["my_role"] = "NON_STRIKER"
            else:
                state["my_role"] = "FIELDING"
            await self.send(p, state)

    def _save_match_stats(self, room: Room, match: Match) -> None:
        """Persist stats to DB after match completion."""
        db = SessionLocal()
        try:
            game_format = match.mode
            if game_format == "tournament":
                game_format = "tournament"

            all_players = match.side_a + match.side_b
            for player_name in all_players:
                is_winner = match.winner and player_name in match.winner

                bat_data = None
                bowl_data = None

                for inn in [match.innings_1, match.innings_2]:
                    if inn and player_name in inn.batting_cards:
                        card = inn.batting_cards[player_name]
                        bat_data = {
                            "runs": card.runs, "balls": card.balls,
                            "fours": card.fours, "sixes": card.sixes,
                        }
                    if inn and player_name in inn.bowling_cards:
                        card = inn.bowling_cards[player_name]
                        bowl_data = {
                            "wickets": card.wickets,
                            "runs_conceded": card.runs_conceded,
                            "overs": card.overs_completed + card.balls_bowled_in_over / 6,
                        }

                update_player_stats(db, player_name, game_format,
                                    batting_data=bat_data,
                                    bowling_data=bowl_data,
                                    won=is_winner)
        finally:
            db.close()

    # ── Tournament ──
    async def _start_tournament(self, room: Room, player: PlayerConn) -> None:
        if player.username != room.host:
            return
        usernames = [p.username for p in room.players.values()]
        if len(usernames) < 4:
            await self.send(player, {"type": "ERROR", "msg": "Need at least 4 players."})
            return

        room.tournament = Tournament(usernames, room.overs, room.wickets)

        # Update tournaments_played for all players
        db = SessionLocal()
        try:
            from backend.models import FormatStats, Player
            for u in usernames:
                player = db.query(Player).filter(Player.username == u).first()
                if player:
                    fs = db.query(FormatStats).filter(
                        FormatStats.player_id == player.id,
                        FormatStats.format == "tournament"
                    ).first()
                    if fs:
                        fs.tournaments_played += 1
            db.commit()
        finally:
            db.close()

        await self.broadcast(room, {
            "type": "TOURNAMENT_STANDINGS",
            "standings": room.tournament.get_sorted_standings(),
            "phase": room.tournament.phase,
            "info": room.tournament.to_dict(),
        })
        await self._start_next_tournament_match(room)

    async def _start_next_tournament_match(self, room: Room) -> None:
        t = room.tournament
        if not t:
            return

        if t.phase == Tournament.PHASE_GROUP:
            pair = t.get_next_group_match()
            if pair:
                await self._create_tournament_match(room, pair[0], pair[1])
        elif t.phase in (Tournament.PHASE_Q1, Tournament.PHASE_ELIM,
                         Tournament.PHASE_Q2, Tournament.PHASE_FINAL):
            pair = t.get_current_playoff_match()
            if pair:
                await self.broadcast(room, {
                    "type": "TOURNAMENT_PHASE",
                    "phase": t.phase, "match": list(pair),
                })
                await self._create_tournament_match(room, pair[0], pair[1])
        elif t.phase == Tournament.PHASE_COMPLETE:
            await self.broadcast(room, {
                "type": "TOURNAMENT_OVER",
                "champion": t.champion,
                "standings": t.get_sorted_standings(),
            })
            room.tournament = None

    async def _create_tournament_match(self, room: Room, p1: str, p2: str) -> None:
        match_id = str(uuid.uuid4())[:8]
        room.match = Match(
            match_id=match_id, mode="tournament",
            side_a=[p1], side_b=[p2],
            total_overs=room.overs, total_wickets=room.wickets,
        )
        room.pending_moves = {}
        await self._initiate_toss(room)

    async def _advance_tournament(self, room: Room, match: Match) -> None:
        t = room.tournament
        if not t:
            return

        winner = match.winner if match.winner != "TIE" else match.side_a[0]
        nrr = match.get_nrr_data()
        p1, p2 = match.side_a[0], match.side_b[0]

        if t.phase == Tournament.PHASE_GROUP:
            t.record_group_result(p1, p2, winner, nrr)
            await self.broadcast(room, {
                "type": "TOURNAMENT_STANDINGS",
                "standings": t.get_sorted_standings(),
                "phase": t.phase, "info": t.to_dict(),
            })
        else:
            loser = p2 if winner == p1 else p1
            t.record_playoff_result(winner, loser)

        await asyncio.sleep(3)
        await self._start_next_tournament_match(room)


# Singleton
room_manager = RoomManager()
