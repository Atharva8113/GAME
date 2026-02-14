/**
 * Lobby — Host controls, player list, game settings, team assignment.
 */
import { useState } from 'react'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'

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

interface Props {
    lobby: LobbyData
    username: string
    sendMsg: (msg: Record<string, unknown>) => void
}

const MODE_LABELS: Record<string, string> = {
    '1v1': '1v1 Quick Match',
    'tournament': 'Tournament',
    '2v2': '2v2 Teams',
}

export default function Lobby({ lobby, username, sendMsg }: Props) {
    const isHost = username === lobby.host
    const [mode, setMode] = useState(lobby.mode)
    const [overs, setOvers] = useState(lobby.overs)
    const [wickets, setWickets] = useState(lobby.wickets)
    const [assignPlayer, setAssignPlayer] = useState('')

    const overOptions = mode === '2v2' ? [5, 10] : [2, 5]
    const wicketRange = mode === '2v2' ? [2, 3, 4, 5] : [1, 2, 3]

    const applySettings = () => {
        sendMsg({ action: 'CONFIGURE', mode, overs, wickets })
    }

    return (
        <div className="max-w-4xl mx-auto space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Player List */}
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center justify-between">
                            Players ({lobby.players.length})
                            <Badge variant="secondary">{MODE_LABELS[lobby.mode] ?? lobby.mode}</Badge>
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="space-y-2">
                            {lobby.players.map(p => (
                                <div
                                    key={p.username}
                                    className="flex items-center justify-between p-2 rounded-md bg-secondary/50"
                                >
                                    <div className="flex items-center gap-2">
                                        <span className="font-medium">{p.username}</span>
                                        {p.username === lobby.host && <Badge variant="default">Host</Badge>}
                                        {p.is_captain && <Badge className="bg-yellow-600">Captain</Badge>}
                                    </div>
                                    <div className="flex items-center gap-1">
                                        {p.team && <Badge variant="outline">Team {p.team}</Badge>}
                                        {p.in_match && <Badge variant="destructive">Playing</Badge>}
                                    </div>
                                </div>
                            ))}
                            {lobby.players.length === 0 && (
                                <p className="text-muted-foreground text-sm">No players yet...</p>
                            )}
                        </div>
                    </CardContent>
                </Card>

                {/* Settings */}
                <Card>
                    <CardHeader>
                        <CardTitle>Match Settings</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        {/* Mode */}
                        <div>
                            <label className="text-sm font-medium mb-1 block">Mode</label>
                            <div className="flex gap-2">
                                {Object.entries(MODE_LABELS).map(([val, label]) => (
                                    <Button
                                        key={val}
                                        variant={mode === val ? 'default' : 'outline'}
                                        size="sm"
                                        disabled={!isHost}
                                        onClick={() => setMode(val)}
                                    >
                                        {label}
                                    </Button>
                                ))}
                            </div>
                        </div>

                        {/* Overs */}
                        <div>
                            <label className="text-sm font-medium mb-1 block">Overs</label>
                            <div className="flex gap-2">
                                {overOptions.map(o => (
                                    <Button
                                        key={o}
                                        variant={overs === o ? 'default' : 'outline'}
                                        size="sm"
                                        disabled={!isHost}
                                        onClick={() => setOvers(o)}
                                    >
                                        {o} overs
                                    </Button>
                                ))}
                            </div>
                        </div>

                        {/* Wickets */}
                        <div>
                            <label className="text-sm font-medium mb-1 block">Wickets</label>
                            <div className="flex gap-2">
                                {wicketRange.map(w => (
                                    <Button
                                        key={w}
                                        variant={wickets === w ? 'default' : 'outline'}
                                        size="sm"
                                        disabled={!isHost}
                                        onClick={() => setWickets(w)}
                                    >
                                        {w}
                                    </Button>
                                ))}
                            </div>
                        </div>

                        {isHost && (
                            <Button onClick={applySettings} variant="secondary" className="w-full">
                                Apply Settings
                            </Button>
                        )}

                        {/* 2v2 Team Assignment (Host only) */}
                        {mode === '2v2' && isHost && (
                            <div className="border-t pt-4 space-y-3">
                                <h4 className="font-semibold text-sm">Team Assignment</h4>
                                {(['A', 'B'] as const).map(team => (
                                    <div key={team} className="text-sm">
                                        <span className="font-medium">
                                            {lobby.team_names[team]}:
                                        </span>{' '}
                                        {lobby.teams[team]?.join(', ') || 'empty'}
                                        {lobby.captains[team] && (
                                            <span className="text-yellow-500 ml-1">
                                                (C: {lobby.captains[team]})
                                            </span>
                                        )}
                                    </div>
                                ))}
                                <div className="flex gap-2">
                                    <Input
                                        placeholder="Player name"
                                        value={assignPlayer}
                                        onChange={e => setAssignPlayer(e.target.value)}
                                        className="flex-1"
                                    />
                                    <Button size="sm" onClick={() => {
                                        sendMsg({ action: 'ASSIGN_TEAM', player: assignPlayer, team: 'A' })
                                        setAssignPlayer('')
                                    }}>→ A</Button>
                                    <Button size="sm" onClick={() => {
                                        sendMsg({ action: 'ASSIGN_TEAM', player: assignPlayer, team: 'B' })
                                        setAssignPlayer('')
                                    }}>→ B</Button>
                                </div>
                                <div className="flex gap-2">
                                    <Button size="sm" variant="outline" onClick={() => {
                                        sendMsg({ action: 'SET_CAPTAIN', team: 'A', captain: assignPlayer })
                                    }}>Set Capt A</Button>
                                    <Button size="sm" variant="outline" onClick={() => {
                                        sendMsg({ action: 'SET_CAPTAIN', team: 'B', captain: assignPlayer })
                                    }}>Set Capt B</Button>
                                </div>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>

            {/* Action Buttons */}
            {isHost && (
                <div className="flex gap-3 justify-center">
                    {mode !== 'tournament' && (
                        <Button
                            size="lg"
                            className="px-8"
                            onClick={() => {
                                applySettings()
                                sendMsg({ action: 'START_MATCH' })
                            }}
                        >
                            🏏 Start Match
                        </Button>
                    )}
                    {mode === 'tournament' && (
                        <Button
                            size="lg"
                            className="px-8"
                            onClick={() => {
                                applySettings()
                                sendMsg({ action: 'START_TOURNAMENT' })
                            }}
                        >
                            🏆 Start Tournament
                        </Button>
                    )}
                </div>
            )}

            {!isHost && (
                <p className="text-center text-muted-foreground text-sm">
                    Waiting for host to start the match...
                </p>
            )}
        </div>
    )
}
