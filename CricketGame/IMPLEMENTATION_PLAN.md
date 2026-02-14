# Nagarkot Cricket Tournament - Implementation Plan

## Architecture
```
CricketGame/
├── run_server.py           # Server entry point
├── run_client.py           # Client entry point
├── shared/
│   ├── __init__.py
│   └── protocol.py         # Message types, constants
├── server/
│   ├── __init__.py
│   ├── server.py            # TCP server + client handler
│   ├── game_engine.py       # Ball, Over, Innings, Match logic
│   ├── tournament.py        # Round-robin + IPL playoffs
│   ├── team_manager.py      # 2v2 captain/team logic
│   └── player_store.py      # Login/Register + JSON stats
├── client/
│   ├── __init__.py
│   ├── app.py               # Main GUI application (screen manager)
│   ├── network.py           # Socket send/receive thread
│   ├── graphics.py          # Canvas stadium + particle system
│   ├── screens/
│   │   ├── __init__.py
│   │   ├── login_screen.py
│   │   ├── menu_screen.py
│   │   ├── lobby_screen.py
│   │   ├── toss_screen.py
│   │   ├── game_screen.py
│   │   └── scorecard_screen.py
├── data/
│   └── players.json         # Persistent player data
└── requirements.txt
```

## Game Modes

### 1v1 Quick Match
- Overs: 2 or 5 (host picks)
- Wickets: 1-3 (configurable)
- Toss → Bat/Bowl choice → Play

### Tournament (Round-Robin + IPL Playoffs)
- Min 4 players required
- Overs: 2 or 5
- Wickets: 1-3
- Group Stage: Round-robin, Win=2, Tie=1, Loss=0, NRR tiebreak
- Playoffs (IPL format):
  - Qualifier 1: #1 vs #2 → Winner to FINAL
  - Eliminator: #3 vs #4 → Loser OUT
  - Qualifier 2: Loser of Q1 vs Winner of Eliminator
  - FINAL: Winner of Q1 vs Winner of Q2

### 2v2 Team Mode
- Overs: 5 or 10
- Wickets: 2-5 per team
- Host assigns players to Team A / Team B
- Each team designates a Captain who:
  - Names the team
  - Picks batting order (striker/non-striker)
  - Picks bowling order (who bowls which over)
  - Decides after wickets/overs
- Strike rotation: on 1 and 3 runs ONLY
- Bowling: Alternate overs between 2 bowlers
- When batsman is out, remaining batsman continues solo

## Toss Mechanism
1. Server randomly picks one player to "call" (Heads/Tails)
2. Server flips coin (random)
3. Result shown to both
4. Winner picks: Bat First or Bowl First

## Scorecard Data Model
```
Per Batting Innings:
  Player | Runs | Balls | 4s | 6s | SR | Dismissal

Per Bowling Innings:
  Player | Overs | Runs | Wickets | Econ

Match Summary:
  Team/Player Score: 50/2 (5.0 ov)
  Target: 51 runs
  Result: "Player X won by 5 runs"
```

## Player Stats (Persistent)
- username / password (hashed)
- matches_played, matches_won
- runs_scored, highest_score, balls_faced
- fours, sixes, fifties, hundreds
- wickets_taken, best_bowling, runs_conceded
- tournaments_played, tournaments_won
