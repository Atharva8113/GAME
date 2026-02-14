/**
 * Scorecard — Full match scorecard with batting and bowling tables.
 */
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'

interface BatEntry {
    name: string; runs: number; balls: number; fours: number; sixes: number; sr: number; dismissal: string
}
interface BowlEntry {
    name: string; overs: string; runs: number; wickets: number; econ: number
}
interface InningsData {
    batting: BatEntry[]
    bowling: BowlEntry[]
    total_runs: number
    wickets: number
    overs: string
}

interface Props {
    data: Record<string, unknown>
    onBack: () => void
}

function InningsCard({ title, innings }: { title: string; innings: InningsData }) {
    return (
        <Card>
            <CardHeader>
                <CardTitle className="text-lg">
                    {title} — {innings.total_runs}/{innings.wickets} ({innings.overs} ov)
                </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
                {/* Batting Table */}
                <div>
                    <h4 className="text-sm font-bold text-yellow-400 mb-2">🏏 Batting</h4>
                    <div className="overflow-x-auto">
                        <table className="w-full text-xs font-mono">
                            <thead>
                                <tr className="border-b border-border text-muted-foreground">
                                    <th className="text-left py-1 pr-4">Batter</th>
                                    <th className="text-right px-2">R</th>
                                    <th className="text-right px-2">B</th>
                                    <th className="text-right px-2">4s</th>
                                    <th className="text-right px-2">6s</th>
                                    <th className="text-right px-2">SR</th>
                                    <th className="text-left pl-4">Dismissal</th>
                                </tr>
                            </thead>
                            <tbody>
                                {innings.batting.map(b => (
                                    <tr key={b.name} className="border-b border-border/50">
                                        <td className="py-1 pr-4 font-medium">{b.name}</td>
                                        <td className="text-right px-2 font-bold">{b.runs}</td>
                                        <td className="text-right px-2">{b.balls}</td>
                                        <td className="text-right px-2">{b.fours}</td>
                                        <td className="text-right px-2">{b.sixes}</td>
                                        <td className="text-right px-2">{b.sr.toFixed(1)}</td>
                                        <td className="text-left pl-4 text-muted-foreground">{b.dismissal}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Bowling Table */}
                <div>
                    <h4 className="text-sm font-bold text-blue-400 mb-2">🎳 Bowling</h4>
                    <div className="overflow-x-auto">
                        <table className="w-full text-xs font-mono">
                            <thead>
                                <tr className="border-b border-border text-muted-foreground">
                                    <th className="text-left py-1 pr-4">Bowler</th>
                                    <th className="text-right px-2">O</th>
                                    <th className="text-right px-2">R</th>
                                    <th className="text-right px-2">W</th>
                                    <th className="text-right px-2">Econ</th>
                                </tr>
                            </thead>
                            <tbody>
                                {innings.bowling.map(bw => (
                                    <tr key={bw.name} className="border-b border-border/50">
                                        <td className="py-1 pr-4 font-medium">{bw.name}</td>
                                        <td className="text-right px-2">{bw.overs}</td>
                                        <td className="text-right px-2">{bw.runs}</td>
                                        <td className="text-right px-2 font-bold">{bw.wickets}</td>
                                        <td className="text-right px-2">{bw.econ.toFixed(1)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </CardContent>
        </Card>
    )
}

export default function Scorecard({ data, onBack }: Props) {
    const resultText = data.result_text as string
    const scorecard1 = data.scorecard_1 as InningsData | undefined
    const scorecard2 = data.scorecard_2 as InningsData | undefined

    return (
        <div className="max-w-2xl mx-auto space-y-6">
            <div className="text-center space-y-2">
                <h1 className="text-3xl font-bold">📋 Match Scorecard</h1>
                <p className="text-xl font-semibold text-yellow-400">{resultText}</p>
            </div>

            {scorecard1 && <InningsCard title="1st Innings" innings={scorecard1} />}
            {scorecard2 && <InningsCard title="2nd Innings" innings={scorecard2} />}

            <div className="text-center">
                <Button size="lg" onClick={onBack}>
                    Back to Lobby
                </Button>
            </div>
        </div>
    )
}
