import { Routes, Route, Navigate } from 'react-router-dom'
import { useState } from 'react'
import LoginPage from './pages/LoginPage'
import RoomPage from './pages/RoomPage'

function App() {
  const [token, setToken] = useState<string>(sessionStorage.getItem('token') ?? '')
  const [username, setUsername] = useState<string>(sessionStorage.getItem('username') ?? '')

  const handleAuth = (newToken: string, newUsername: string) => {
    setToken(newToken)
    setUsername(newUsername)
    sessionStorage.setItem('token', newToken)
    sessionStorage.setItem('username', newUsername)
  }

  const handleLogout = () => {
    setToken('')
    setUsername('')
    sessionStorage.clear()
  }

  if (!token) {
    return <LoginPage onAuth={handleAuth} />
  }

  return (
    <div className="dark min-h-screen">
      <Routes>
        <Route path="/room/:roomCode" element={
          <RoomPage token={token} username={username} onLogout={handleLogout} />
        } />
        <Route path="/" element={
          <RoomPage token={token} username={username} onLogout={handleLogout} />
        } />
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </div>
  )
}

export default App
