/**
 * RoomPage — The main game hub.
 * Handles: Room creation/joining, lobby, toss, game, scorecard, and tournament.
 * Uses a WebSocket for real-time communication with the backend.
 */
import { useState, useEffect, useRef, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import Lobby from '@/components/Lobby'
import TossScreen from '@/components/TossScreen'
import GameBoard from '@/components/GameBoard'
import Scorecard from '@/components/Scorecard'
import StandingsView from '@/components/StandingsView'

// Types
interface LobbyData {
    players: Array<{ username: string; team: string | null; is_captain: boolean; in_match: boolean }>
    host: string
    mode: string
    overs: number
    wickets: number
    teams: Record<string, string[]>
    team_names: Record<string, string>
    captains: Record<string, string | null>
    room_code: string
}

interface MatchState {
    mode: string
    innings: number
    batting_side: string[]
    bowling_side: string[]
    striker: string
    non_striker: string | null
    bowler: string
    total_runs: number
    wickets: number
    overs: string
    total_overs: number
    target: number | null
    batting_card: Array<Record<string, unknown>>
    bowling_card: Array<Record<string, unknown>>
    my_role: string
}

type Screen = 'home' | 'lobby' | 'toss' | 'toss_result' | 'toss_choose' | 'toss_decision' | 'game' | 'scorecard' | 'standings' | 'tournament_over'

interface Props {
    token: string
    username: string
    onLogout: () => void
}

const API = window.location.origin

export default function RoomPage({ token, username, onLogout }: Props) {
    const { roomCode: urlRoomCode } = useParams<{ roomCode: string }>()
    const navigate = useNavigate()

    const [screen, setScreen] = useState<Screen>(urlRoomCode ? 'lobby' : 'home')
    const [roomCode, setRoomCode] = useState(urlRoomCode ?? '')
    const [joinCode, setJoinCode] = useState('')

    // Game state
    const [lobby, setLobby] = useState<LobbyData | null>(null)
    const [matchState, setMatchState] = useState<MatchState | null>(null)
    const [tossData, setTossData] = useState<Record<string, unknown>>({})
    const [scorecardData, setScorecardData] = useState<Record<string, unknown>>({})
    const [standingsData, setStandingsData] = useState<Record<string, unknown>>({})
    const [ballFlash, setBallFlash] = useState<Record<string, unknown> | null>(null)
    const [error, setError] = useState('')

    const wsRef = useRef<WebSocket | null>(null)

    // WebSocket message handler
    const handleWsMessage = useCallback((msg: Record<string, unknown>) => {
        const type = msg.type as string

        switch (type) {
            case 'LOBBY_UPDATE':
                setLobby(msg as unknown as LobbyData)
                if (screen === 'home') setScreen('lobby')
                break

            case 'TOSS_CALLER':
            case 'TOSS_WAITING':
                setTossData(msg)
                setScreen('toss')
                break

            case 'TOSS_RESULT':
                setTossData(msg)
                setScreen('toss_result')
                break

            case 'TOSS_CHOOSE':
                setScreen('toss_choose')
                break

            case 'TOSS_DECISION':
                setTossData(msg)
                setScreen('toss_decision')
                setTimeout(() => setScreen('game'), 3000)
                break

            case 'MATCH_STATE':
                setMatchState(msg as unknown as MatchState)
                if (screen !== 'game') setScreen('game')
                break

            case 'BALL_RESULT':
                setBallFlash(msg)
                setTimeout(() => setBallFlash(null), 1500)
                break

            case 'INNINGS_BREAK':
                // Brief pause handled by server, next MATCH_STATE comes automatically
                break

            case 'MATCH_OVER':
                setScorecardData(msg)
                setScreen('scorecard')
                setMatchState(null)
                break

            case 'TOURNAMENT_STANDINGS':
                setStandingsData(msg)
                if (screen !== 'game' && screen !== 'toss') setScreen('standings')
                break

            case 'TOURNAMENT_PHASE':
                // Tournament match announcement
                setStandingsData(msg)
                break

            case 'TOURNAMENT_OVER':
                setStandingsData(msg)
                setScreen('tournament_over')
                break

            case 'ERROR':
                setError(msg.msg as string)
                setTimeout(() => setError(''), 5000)
                break
        }
    }, [screen])

    // Connect WebSocket
    const connectWs = useCallback((code: string) => {
        if (wsRef.current) {
            wsRef.current.close()
        }

        const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
        const wsUrl = `${wsProtocol}//${window.location.host}/ws/${code}?token=${token}`
        const ws = new WebSocket(wsUrl)

        ws.onopen = () => {
            console.log('🟢 Connected to room', code)
            setRoomCode(code)
            setScreen('lobby')
        }

        ws.onmessage = (evt) => {
            try {
                const msg = JSON.parse(evt.data)
                handleWsMessage(msg)
            } catch {
                console.error('Invalid message from server')
            }
        }

        ws.onclose = () => {
            console.log('🔴 Disconnected from room')
        }

        ws.onerror = () => {
            setError('WebSocket connection failed.')
        }

        wsRef.current = ws
    }, [token, handleWsMessage])

    // Auto-connect if URL has room code
    useEffect(() => {
        if (urlRoomCode && !wsRef.current) {
            connectWs(urlRoomCode)
        }
        return () => {
            wsRef.current?.close()
        }
    }, [urlRoomCode, connectWs])

    // Send to server
    const sendMsg = useCallback((msg: Record<string, unknown>) => {
        if (wsRef.current?.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify(msg))
        }
    }, [])

    // Room creation
    const createRoom = async () => {
        try {
            const res = await fetch(`${API}/rooms?token=${token}`, { method: 'POST' })
            const data = await res.json()
            if (res.ok) {
                const code = data.room_code as string
                navigate(`/room/${code}`)
                connectWs(code)
            } else {
                setError(data.detail || 'Failed to create room.')
            }
        } catch {
            setError('Cannot connect to server.')
        }
    }

    // Room joining
    const joinRoom = () => {
        const code = joinCode.trim().toUpperCase()
        if (!code) return
        navigate(`/room/${code}`)
        connectWs(code)
    }

    const backToLobby = () => {
        setScreen('lobby')
        setMatchState(null)
    }

    const shareLink = `${window.location.origin}/room/${roomCode}`

    // ── Render ──

    if (screen === 'home') {
        return (
            <div className="min-h-screen flex items-center justify-center bg-background p-4">
                <div className="w-full max-w-lg space-y-6">
                    <div className="text-center">
                        <h1 className="text-3xl font-bold mb-1">🏏 Nagarkot Cricket</h1>
                        <p className="text-muted-foreground">Welcome, {username}!</p>
                    </div>

                    <Card>
                        <CardHeader>
                            <CardTitle>Create a Room</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <Button onClick={createRoom} className="w-full" size="lg">
                                Create New Room
                            </Button>
                            <p className="text-xs text-muted-foreground mt-2 text-center">
                                You'll be the host. Share the room link with friends.
                            </p>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle>Join a Room</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-3">
                            <Input
                                placeholder="Enter room code (e.g. ABC123)"
                                value={joinCode}
                                onChange={e => setJoinCode(e.target.value.toUpperCase())}
                                onKeyDown={e => e.key === 'Enter' && joinRoom()}
                            />
                            <Button onClick={joinRoom} variant="secondary" className="w-full">
                                Join Room
                            </Button>
                        </CardContent>
                    </Card>

                    <div className="text-center">
                        <Button variant="ghost" onClick={onLogout} className="text-muted-foreground">
                            Logout
                        </Button>
                    </div>

                    {error && <p className="text-sm text-destructive text-center">{error}</p>}
                </div>
            </div>
        )
    }

    return (
        <div className="min-h-screen bg-background">
            {/* Top Bar */}
            <div className="border-b border-border px-4 py-2 flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <span className="text-lg font-bold">🏏 Nagarkot Cricket</span>
                    {roomCode && (
                        <Badge variant="outline" className="font-mono">
                            Room: {roomCode}
                        </Badge>
                    )}
                </div>
                <div className="flex items-center gap-2">
                    <span className="text-sm text-muted-foreground">{username}</span>
                    {screen === 'lobby' && (
                        <Button variant="ghost" size="sm" onClick={() => {
                            navigator.clipboard.writeText(shareLink)
                            setError('Link copied!')
                            setTimeout(() => setError(''), 2000)
                        }}>
                            📋 Copy Link
                        </Button>
                    )}
                    <Button variant="ghost" size="sm" onClick={onLogout}>Logout</Button>
                </div>
            </div>

            {error && (
                <div className="bg-destructive/10 text-destructive text-center py-2 text-sm">
                    {error}
                </div>
            )}

            {/* Screen Router */}
            <div className="p-4">
                {screen === 'lobby' && lobby && (
                    <Lobby
                        lobby={lobby}
                        username={username}
                        sendMsg={sendMsg}
                    />
                )}

                {(screen === 'toss' || screen === 'toss_result' || screen === 'toss_choose' || screen === 'toss_decision') && (
                    <TossScreen
                        screen={screen}
                        tossData={tossData}
                        username={username}
                        sendMsg={sendMsg}
                    />
                )}

                {screen === 'game' && matchState && (
                    <GameBoard
                        state={matchState}
                        username={username}
                        ballFlash={ballFlash}
                        sendMsg={sendMsg}
                    />
                )}

                {screen === 'scorecard' && (
                    <Scorecard
                        data={scorecardData}
                        onBack={backToLobby}
                    />
                )}

                {(screen === 'standings' || screen === 'tournament_over') && (
                    <StandingsView
                        data={standingsData}
                        isOver={screen === 'tournament_over'}
                        onBack={backToLobby}
                    />
                )}
            </div>
        </div>
    )
}
