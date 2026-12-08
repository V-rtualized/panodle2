import React from 'react'
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useLocation
} from 'react-router-dom'
import ErrorBoundary from './components/ErrorBoundary'
import Navigation from './components/Navigation'
import Game from './pages/Game'
import Trails from './pages/Trails'
import MapPage from './pages/Map'
import Stats from './pages/Stats'
import LeaderboardPage from './pages/Leaderboard'
import './App.css'

// The game used to live under /classic; old links still work.
const ClassicRedirect = () => {
  const { pathname, search } = useLocation()
  return (
    <Navigate to={pathname.replace(/^\/classic/, '/game') + search} replace />
  )
}

const App = () => (
  <ErrorBoundary>
    <BrowserRouter>
      <Navigation />
      <Routes>
        <Route path="/" element={<Navigate to="/game" replace />} />
        <Route path="/game/*" element={<Game />} />
        <Route path="/classic/*" element={<ClassicRedirect />} />
        {/* No tab: kept for the run map editor (?edit=connections). */}
        <Route path="/trails" element={<Trails />} />
        {/* No tab: the whole map; a click on a run shows its data. */}
        <Route path="/map" element={<MapPage />} />
        <Route path="/leaderboard" element={<LeaderboardPage />} />
        <Route path="/stats" element={<Stats />} />
      </Routes>
    </BrowserRouter>
  </ErrorBoundary>
)

export default App
