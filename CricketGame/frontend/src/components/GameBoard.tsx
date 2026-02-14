/**
 * GameBoard — Live match view with score, ball buttons, and mini scorecard.
 */
import { useState } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'

interface BatCard {
    name: string; runs: number; balls: number; fours: number; sixes: number; sr: number; dismissal: string; is_out: boolean
}
interface BowlCard {
    name: string; overs: string; runs: number; wickets: number; econ: number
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
    batting_card: BatCard[]
    bowling_card: BowlCard[]
    my_role: string
}

interface Props {
    state: MatchState
    username: string
    ballFlash: Record<string, unknown> | null
    sendMsg: (msg: Record<string, unknown>) => void
}

const ROLE_LABELS: Record<string, { text: string; icon: string; active: boolean }> = {
    BATTING: { text: 'You are BATTING – pick your number!', icon: '🏏', active: true },
    BOWLING: { text: 'You are BOWLING – pick your number!', icon: '🎳', active: true },
    NON_STRIKER: { text: 'You are Non-Striker – waiting...', icon: '🏃', active: false },
    FIELDING: { text: 'You are Fielding – waiting...', icon: '🧤', active: false },
}

export default function GameBoard({ state, username, ballFlash, sendMsg }: Props) {
    const [hasSent, setHasSent] = useState(false)
    const role = ROLE_LABELS[state.my_role] ?? { text: 'Spectating', icon: '👀', active: false }

    const sendMove = (move: number) => {
        sendMsg({ action: 'GAME_MOVE', move })
        setHasSent(true)
        // Re-enable after next state update
        setTimeout(() => setHasSent(false), 3000)
    }

    const need = state.target ? state.target - state.total_runs : null

    return (
        <div className="max-w-3xl mx-auto space-y-4">
            {/* Score Header */}
            <div className="flex items-center justify-between">
                <div>
                    <p className="text-sm text-muted-foreground">
                        Innings {state.innings} • {state.batting_side.join(', ')}
                    </p>
                </div>
                <div className="text-right">
                    <span className="text-4xl font-bold tracking-tight">
                        {state.total_runs}/{state.wickets}
                    </span>
                    <span className="text-muted-foreground ml-2">
                        ({state.overs}/{state.total_overs} ov)
                    </span>
                </div>
            </div>

            {state.target && (
                <div className="text-center text-sm text-muted-foreground">
                    Target: {state.target} • Need {need} run(s)
                </div>
            )}

            {/* Ball Flash Effect */}
            {ballFlash && (
                <div className="text-center animate-flash">
                    {ballFlash.is_out ? (
                        <span className="text-5xl font-black text-destructive">WICKET! 🔴</span>
                    ) : (ballFlash.runs as number) === 6 ? (
                        <span className="text-5xl font-black text-yellow-400">SIX! 💥</span>
                    ) : (ballFlash.runs as number) === 4 ? (
                        <span className="text-5xl font-black text-green-400">FOUR! 🏏</span>
                    ) : (
                        <span className="text-4xl font-bold text-foreground">+{ballFlash.runs as number}</span>
                    )}
                </div>
            )}

            {/* Stadium Visual */}
            <Card className="overflow-hidden">
                <div className="bg-green-900 h-48 relative flex items-center justify-center rounded-t-lg">
                    {/* Boundary */}
                    <div className="absolute inset-4 border-2 border-white/30 border-dashed rounded-full" />
                    {/* Pitch */}
                    <div className="w-64 h-16 bg-amber-700/80 rounded border border-amber-600 flex items-center justify-between px-4">
                        {/* Stumps */}
                        <div className="flex gap-0.5">
                            {[0, 1, 2].map(i => (
                                <div key={i} className="w-1 h-8 bg-white rounded-sm" />
                            ))}
                        </div>
                        <div className="text-center text-white text-xs">
                            <div className="font-bold">{state.striker}</div>
                            <div className="text-white/60">{state.bowler} bowling</div>
                        </div>
                        <div className="flex gap-0.5">
                            {[0, 1, 2].map(i => (
                                <div key={i} className="w-1 h-8 bg-white rounded-sm" />
                            ))}
                        </div>
                    </div>
                </div>
            </Card>

            {/* Role & Buttons */}
            <div className="text-center space-y-3">
                <Badge variant={role.active ? 'default' : 'secondary'} className="text-sm px-4 py-1">
                    {role.icon} {role.text}
                </Badge>

                <div className="flex justify-center gap-2">
                    {[1, 2, 3, 4, 5, 6].map(n => (
                        <Button
                            key={n}
                            size="lg"
                            variant={n === 4 || n === 6 ? 'default' : 'outline'}
                            className="w-14 h-14 text-xl font-bold"
                            disabled={!role.active || hasSent}
                            onClick={() => sendMove(n)}
                        >
                            {n}
                        </Button>
                    ))}
                </div>
            </div>

            {/* Mini Scorecard */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Card>
                    <CardContent className="pt-4">
                        <h4 className="font-semibold text-sm mb-2 text-yellow-400">🏏 Batting</h4>
                        <div className="space-y-1 font-mono text-xs">
                            <div className="flex justify-between text-muted-foreground font-bold">
                                <span className="w-24">Batter</span>
                                <span className="w-8 text-right">R</span>
                                <span className="w-8 text-right">B</span>
                                <span className="w-8 text-right">4s</span>
                                <span className="w-8 text-right">6s</span>
                                <span className="w-12 text-right">SR</span>
                            </div>
                            {state.batting_card.map((bc: BatCard) => (
                                <div
                                    key={bc.name}
                                    className={`flex justify-between ${bc.name === state.striker ? 'text-yellow-400 font-bold' : ''}`}
                                >
                                    <span className="w-24 truncate">
                                        {bc.name}{bc.name === state.striker ? '*' : ''}
                                    </span>
                                    <span className="w-8 text-right">{bc.runs}</span>
                                    <span className="w-8 text-right">{bc.balls}</span>
                                    <span className="w-8 text-right">{bc.fours}</span>
                                    <span className="w-8 text-right">{bc.sixes}</span>
                                    <span className="w-12 text-right">{bc.sr}</span>
                                </div>
                            ))}
                        </div>
                    </CardContent>
                </Card>

                <Card>
                    <CardContent className="pt-4">
                        <h4 className="font-semibold text-sm mb-2 text-blue-400">🎳 Bowling</h4>
                        <div className="space-y-1 font-mono text-xs">
                            <div className="flex justify-between text-muted-foreground font-bold">
                                <span className="w-24">Bowler</span>
                                <span className="w-10 text-right">O</span>
                                <span className="w-8 text-right">R</span>
                                <span className="w-8 text-right">W</span>
                                <span className="w-10 text-right">Econ</span>
                            </div>
                            {state.bowling_card.map((bw: BowlCard) => (
                                <div
                                    key={bw.name}
                                    className={`flex justify-between ${bw.name === state.bowler ? 'text-blue-400 font-bold' : ''}`}
                                >
                                    <span className="w-24 truncate">
                                        {bw.name}{bw.name === state.bowler ? '*' : ''}
                                    </span>
                                    <span className="w-10 text-right">{bw.overs}</span>
                                    <span className="w-8 text-right">{bw.runs}</span>
                                    <span className="w-8 text-right">{bw.wickets}</span>
                                    <span className="w-10 text-right">{bw.econ}</span>
                                </div>
                            ))}
                        </div>
                    </CardContent>
                </Card>
            </div>
        </div>
    )
}
