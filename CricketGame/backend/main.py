"""
Nagarkot Cricket Tournament — FastAPI Backend
==============================================
REST endpoints for auth + room creation.
WebSocket endpoint for real-time gameplay.
"""
from contextlib import asynccontextmanager

from fastapi import FastAPI, WebSocket, WebSocketDisconnect, Depends, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sqlalchemy.orm import Session

from backend.config import HOST, PORT
from backend.database import init_db, get_db
from backend.auth import (
    register_player, login_player, decode_token, get_player_stats,
)
from backend.ws_manager import room_manager, PlayerConn


# ── Lifespan: create tables on startup ──
@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    print("🏏 Nagarkot Cricket Server ready!")
    yield


app = FastAPI(title="Nagarkot Cricket", lifespan=lifespan)

# Allow all origins for LAN usage
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Pydantic Schemas ──

class AuthRequest(BaseModel):
    username: str
    password: str


class RoomCreate(BaseModel):
    pass  # No body needed, host is from token


# ── Auth Endpoints ──

@app.post("/auth/register")
def register(req: AuthRequest, db: Session = Depends(get_db)):
    ok, msg = register_player(db, req.username, req.password)
    if not ok:
        raise HTTPException(status_code=400, detail=msg)
    return {"msg": msg}


@app.post("/auth/login")
def login(req: AuthRequest, db: Session = Depends(get_db)):
    ok, msg, token = login_player(db, req.username, req.password)
    if not ok:
        raise HTTPException(status_code=401, detail=msg)
    return {"msg": msg, "token": token, "username": req.username}


@app.get("/auth/stats/{username}")
def stats(username: str, db: Session = Depends(get_db)):
    data = get_player_stats(db, username)
    if not data:
        raise HTTPException(status_code=404, detail="Player not found")
    return data


# ── Room Endpoints ──

@app.post("/rooms")
def create_room(token: str = Query(...)):
    username = decode_token(token)
    if not username:
        raise HTTPException(status_code=401, detail="Invalid token")
    code = room_manager.create_room(username)
    return {"room_code": code}


@app.get("/rooms/{code}")
def get_room_info(code: str):
    room = room_manager.get_room(code)
    if not room:
        raise HTTPException(status_code=404, detail="Room not found")
    return {
        "code": room.code,
        "host": room.host,
        "players": room.player_list,
        "mode": room.mode,
        "overs": room.overs,
        "wickets": room.wickets,
    }


# ── WebSocket Endpoint ──

@app.websocket("/ws/{room_code}")
async def websocket_endpoint(ws: WebSocket, room_code: str, token: str = Query(...)):
    username = decode_token(token)
    if not username:
        await ws.close(code=4001, reason="Invalid token")
        return

    room = room_manager.get_room(room_code)
    if not room:
        await ws.close(code=4004, reason="Room not found")
        return

    await ws.accept()
    player = PlayerConn(ws, username)
    room.players[username] = player
    print(f"✅ {username} joined room {room_code}")

    await room_manager.broadcast_lobby(room)

    try:
        while True:
            msg = await ws.receive_json()
            await room_manager.handle_message(room, player, msg)
    except WebSocketDisconnect:
        pass
    except Exception as e:
        print(f"⚠ WebSocket error for {username}: {e}")
    finally:
        room.players.pop(username, None)
        # Clean up team assignments
        for team_list in room.teams.values():
            if username in team_list:
                team_list.remove(username)
        print(f"❌ {username} left room {room_code}")

        if not room.players:
            room_manager.delete_room(room_code)
            print(f"🗑 Room {room_code} deleted (empty)")
        else:
            await room_manager.broadcast_lobby(room)


# ── Entry Point ──

if __name__ == "__main__":
    import uvicorn
    # No --reload to prevent match interruption
    uvicorn.run("backend.main:app", host=HOST, port=PORT, reload=False)
