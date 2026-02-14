import { useState } from 'react'
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'

interface LoginPageProps {
    onAuth: (token: string, username: string) => void
}

const API = window.location.origin

export default function LoginPage({ onAuth }: LoginPageProps) {
    const [username, setUsername] = useState('')
    const [password, setPassword] = useState('')
    const [error, setError] = useState('')
    const [isLoading, setIsLoading] = useState(false)
    const [isRegister, setIsRegister] = useState(false)

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!username.trim() || !password.trim()) {
            setError('Username and password required.')
            return
        }

        setIsLoading(true)
        setError('')

        const endpoint = isRegister ? '/auth/register' : '/auth/login'
        try {
            const res = await fetch(`${API}${endpoint}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username: username.trim(), password }),
            })

            const data = await res.json()

            if (!res.ok) {
                setError(data.detail || 'Something went wrong.')
                setIsLoading(false)
                return
            }

            if (isRegister) {
                // After register, auto-login
                const loginRes = await fetch(`${API}/auth/login`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ username: username.trim(), password }),
                })
                const loginData = await loginRes.json()
                if (loginRes.ok) {
                    onAuth(loginData.token, loginData.username)
                } else {
                    setError(loginData.detail || 'Login failed after registration.')
                }
            } else {
                onAuth(data.token, data.username)
            }
        } catch {
            setError('Cannot connect to server. Is the backend running?')
        } finally {
            setIsLoading(false)
        }
    }

    return (
        <div className="dark min-h-screen flex items-center justify-center bg-background p-4">
            <div className="w-full max-w-md">
                {/* Header */}
                <div className="text-center mb-8">
                    <h1 className="text-4xl font-bold tracking-tight text-foreground mb-2">
                        🏏 Nagarkot Cricket
                    </h1>
                    <p className="text-muted-foreground text-lg">
                        Tournament Edition
                    </p>
                </div>

                <Card className="border-border/50 shadow-xl">
                    <CardHeader>
                        <CardTitle className="text-xl">
                            {isRegister ? 'Create Account' : 'Welcome Back'}
                        </CardTitle>
                        <CardDescription>
                            {isRegister
                                ? 'Register to start playing'
                                : 'Login to join a match'}
                        </CardDescription>
                    </CardHeader>

                    <form onSubmit={handleSubmit}>
                        <CardContent className="space-y-4">
                            <div className="space-y-2">
                                <Label htmlFor="username">Username</Label>
                                <Input
                                    id="username"
                                    placeholder="Enter your username"
                                    value={username}
                                    onChange={e => setUsername(e.target.value)}
                                    autoFocus
                                />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="password">Password</Label>
                                <Input
                                    id="password"
                                    type="password"
                                    placeholder="Enter your password"
                                    value={password}
                                    onChange={e => setPassword(e.target.value)}
                                />
                            </div>

                            {error && (
                                <p className="text-sm text-destructive font-medium">{error}</p>
                            )}
                        </CardContent>

                        <CardFooter className="flex flex-col gap-3">
                            <Button type="submit" className="w-full" disabled={isLoading}>
                                {isLoading ? 'Please wait...' : (isRegister ? 'Register' : 'Login')}
                            </Button>
                            <Button
                                type="button"
                                variant="ghost"
                                className="w-full text-muted-foreground"
                                onClick={() => { setIsRegister(!isRegister); setError('') }}
                            >
                                {isRegister
                                    ? 'Already have an account? Login'
                                    : "Don't have an account? Register"}
                            </Button>
                        </CardFooter>
                    </form>
                </Card>
            </div>
        </div>
    )
}
