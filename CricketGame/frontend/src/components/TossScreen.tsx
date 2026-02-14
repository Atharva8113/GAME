/**
 * TossScreen — Handles toss call, result, choice, and decision display.
 */
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'

interface Props {
    screen: string
    tossData: Record<string, unknown>
    username: string
    sendMsg: (msg: Record<string, unknown>) => void
}

export default function TossScreen({ screen, tossData, username, sendMsg }: Props) {
    const caller = tossData.caller as string | undefined
    const winner = tossData.winner as string | undefined
    const coin = tossData.coin as string | undefined
    const choice = tossData.choice as string | undefined
    const battingFirst = tossData.batting_first as string[] | undefined
    const bowlingFirst = tossData.bowling_first as string[] | undefined

    return (
        <div className="min-h-[60vh] flex items-center justify-center">
            <Card className="w-full max-w-md text-center">
                <CardContent className="pt-8 pb-8 space-y-6">
                    <div className="text-6xl">🪙</div>

                    {screen === 'toss' && (
                        <>
                            <h2 className="text-2xl font-bold">Toss Time!</h2>
                            {caller === username ? (
                                <>
                                    <p className="text-muted-foreground">You call the toss!</p>
                                    <div className="flex gap-4 justify-center">
                                        <Button
                                            size="lg"
                                            className="px-8"
                                            onClick={() => sendMsg({ action: 'TOSS_CALL', call: 'heads' })}
                                        >
                                            Heads
                                        </Button>
                                        <Button
                                            size="lg"
                                            variant="outline"
                                            className="px-8"
                                            onClick={() => sendMsg({ action: 'TOSS_CALL', call: 'tails' })}
                                        >
                                            Tails
                                        </Button>
                                    </div>
                                </>
                            ) : (
                                <p className="text-muted-foreground">
                                    Waiting for <span className="font-bold text-foreground">{caller}</span> to call...
                                </p>
                            )}
                        </>
                    )}

                    {screen === 'toss_result' && (
                        <>
                            <h2 className="text-2xl font-bold">
                                Coin: {coin?.toUpperCase()}
                            </h2>
                            <p className="text-lg">
                                <span className="font-bold text-yellow-400">{winner}</span> won the toss!
                            </p>
                        </>
                    )}

                    {screen === 'toss_choose' && (
                        <>
                            <h2 className="text-2xl font-bold text-yellow-400">
                                You won the toss! 🎉
                            </h2>
                            <p className="text-muted-foreground">Choose wisely:</p>
                            <div className="flex gap-4 justify-center">
                                <Button
                                    size="lg"
                                    className="px-8"
                                    onClick={() => sendMsg({ action: 'TOSS_CHOICE', choice: 'bat' })}
                                >
                                    🏏 Bat First
                                </Button>
                                <Button
                                    size="lg"
                                    variant="outline"
                                    className="px-8"
                                    onClick={() => sendMsg({ action: 'TOSS_CHOICE', choice: 'bowl' })}
                                >
                                    🎳 Bowl First
                                </Button>
                            </div>
                        </>
                    )}

                    {screen === 'toss_decision' && (
                        <>
                            <h2 className="text-2xl font-bold">{winner} won the toss</h2>
                            <p className="text-lg">
                                and chose to <span className="font-bold text-yellow-400">{choice?.toUpperCase()}</span> first
                            </p>
                            <div className="text-sm text-muted-foreground space-y-1 pt-2">
                                <p>🏏 Batting: {battingFirst?.join(', ')}</p>
                                <p>🎳 Bowling: {bowlingFirst?.join(', ')}</p>
                            </div>
                            <p className="text-xs text-muted-foreground animate-pulse">
                                Match starting...
                            </p>
                        </>
                    )}
                </CardContent>
            </Card>
        </div>
    )
}
