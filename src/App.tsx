import { useEffect } from 'react'
import type { ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from '@/store/auth'
import Login from '@/pages/Login'
import Dashboard from '@/pages/Dashboard'
import Players from '@/pages/Players'
import Roster from '@/pages/Roster'
import Bids from '@/pages/Bids'
import Rounds from '@/pages/Rounds'
import RoundDetail from '@/pages/RoundDetail'
import Ranking from '@/pages/Ranking'
import History from '@/pages/History'
import Profile from '@/pages/Profile'
import Admin from '@/pages/Admin'
import PlayerDetail from '@/pages/PlayerDetail'
import GameDetail from '@/pages/GameDetail'
import RealtimeSync from '@/components/RealtimeSync'
import ErrorBoundary from '@/components/ErrorBoundary'

function Protected({ children }: { children: ReactNode }) {
  const { session, loading } = useAuth()
  if (loading) return <p className="p-8">Carregando…</p>
  if (!session) return <Navigate to="/login" replace />
  return <>{children}</>
}

export default function App() {
  const init = useAuth((s) => s.init)
  useEffect(() => {
    void init()
  }, [init])

  return (
    <BrowserRouter>
      <RealtimeSync />
      <ErrorBoundary>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route
          path="/"
          element={
            <Protected>
              <Dashboard />
            </Protected>
          }
        />
        <Route
          path="/jogadores"
          element={
            <Protected>
              <Players />
            </Protected>
          }
        />
        <Route
          path="/elenco"
          element={
            <Protected>
              <Roster />
            </Protected>
          }
        />
        <Route
          path="/lances"
          element={
            <Protected>
              <Bids />
            </Protected>
          }
        />
        <Route
          path="/rodadas"
          element={
            <Protected>
              <Rounds />
            </Protected>
          }
        />
        <Route
          path="/rodadas/:id"
          element={
            <Protected>
              <RoundDetail />
            </Protected>
          }
        />
        <Route
          path="/ranking"
          element={
            <Protected>
              <Ranking />
            </Protected>
          }
        />
        <Route
          path="/admin"
          element={
            <Protected>
              <Admin />
            </Protected>
          }
        />
        <Route
          path="/perfil"
          element={
            <Protected>
              <Profile />
            </Protected>
          }
        />
        <Route
          path="/historico"
          element={
            <Protected>
              <History />
            </Protected>
          }
        />
        <Route
          path="/jogadores/:id"
          element={
            <Protected>
              <PlayerDetail />
            </Protected>
          }
        />
        <Route
          path="/jogos/:id"
          element={
            <Protected>
              <GameDetail />
            </Protected>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </ErrorBoundary>
    </BrowserRouter>
  )
}
