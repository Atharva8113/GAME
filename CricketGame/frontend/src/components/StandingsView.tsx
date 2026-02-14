/**
 * StandingsView — Tournament standings table and playoff bracket.
 */
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'

interface StandingsEntry {
    player: string; played: number; won: number; lost: number; tied: number; points: number; nrr: number
}

interface Props {
    data: Record<string, unknown>
    isOver: boolean
    onBack: () => void
}

const PHASE_LABELS: Record<string, string> = {
    group: 'Group Stage',
    qualifier_1: 'Qualifier 1',
    eliminator: 'Eliminator',
    qualifier_2: 'Qualifier 2',
    final: 'FINAL',
    complete: 'Complete',
}

export default function StandingsView({ data, isOver, onBack }: Props) {
    const standings = (data.standings ?? data.info?.standings ?? []) as StandingsEntry[]
    const phase = (data.phase ?? '') as string
    const champion = data.champion as string | undefined
    const info = data.info as Record<string, unknown> | undefined
    const playoffBracket = info?.playoff_bracket as Record<string, string[] | null> | undefined
    const playoffResults = info?.playoff_results as Record<string, string> | undefined

    return (
        <div className="max-w-2xl mx-auto space-y-6">
            <div className="text-center space-y-2">
                <h1 className="text-3xl font-bold">
                    {isOver ? '🏆 Tournament Complete!' : '🏆 Tournament Standings'}
                </h1>
                {champion && (
                    <p className="text-2xl font-bold text-yellow-400">
                        🥇 Champion: {champion}
                    </p>
                )}
                <Badge variant="secondary" className="text-sm">
                    {PHASE_LABELS[phase] ?? phase}
                </Badge>
            </div>

            {/* Points Table */}
            <Card>
                <CardHeader>
                    <CardTitle>Points Table</CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm font-mono">
                            <thead>
                                <tr className="border-b border-border text-muted-foreground">
                                    <th className="text-left py-2">#</th>
                                    <th className="text-left py-2">Player</th>
                                    <th className="text-right px-2">P</th>
                                    <th className="text-right px-2">W</th>
                                    <th className="text-right px-2">L</th>
                                    <th className="text-right px-2">T</th>
                                    <th className="text-right px-2 font-bold">Pts</th>
                                    <th className="text-right px-2">NRR</th>
                                </tr>
                            </thead>
                            <tbody>
                                {standings.map((entry, idx) => (
                                    <tr
                                        key={entry.player}
                                        className={`border-b border-border/50 ${idx < 2 ? 'text-yellow-400' : ''}`}
                                    >
                                        <td className="py-2">{idx + 1}</td>
                                        <td className="py-2 font-medium">{entry.player}</td>
                                        <td className="text-right px-2">{entry.played}</td>
                                        <td className="text-right px-2">{entry.won}</td>
                                        <td className="text-right px-2">{entry.lost}</td>
                                        <td className="text-right px-2">{entry.tied}</td>
                                        <td className="text-right px-2 font-bold">{entry.points}</td>
                                        <td className="text-right px-2">
                                            {entry.nrr >= 0 ? '+' : ''}{entry.nrr.toFixed(3)}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </CardContent>
            </Card>

            {/* Playoff Bracket */}
            {playoffBracket && Object.values(playoffBracket).some(v => v) && (
                <Card>
                    <CardHeader>
                        <CardTitle>Playoff Bracket</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2 font-mono text-sm">
                        {['qualifier_1', 'eliminator', 'qualifier_2', 'final'].map(key => {
                            const pair = playoffBracket[key]
                            const result = playoffResults?.[key]
                            return (
                                <div key={key} className="flex items-center gap-2">
                                    <Badge variant="outline" className="min-w-24 justify-center">
                                        {PHASE_LABELS[key]}
                                    </Badge>
                                    {pair ? (
                                        <span>
                                            {pair[0]} vs {pair[1]}
                                            {result && (
                                                <span className="text-yellow-400 ml-2">→ {result}</span>
                                            )}
                                        </span>
                                    ) : (
                                        <span className="text-muted-foreground">TBD</span>
                                    )}
                                </div>
                            )
                        })}
                    </CardContent>
                </Card>
            )}

            {!isOver && (
                <p className="text-center text-muted-foreground text-sm animate-pulse">
                    Next match starting soon...
                </p>
            )}

            {isOver && (
                <div className="text-center">
                    <Button size="lg" onClick={onBack}>Back to Lobby</Button>
                </div>
            )}
        </div>
    )
}
