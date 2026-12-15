import React from 'react'
import { Routes, Route, Navigate, useParams } from 'react-router-dom'
import Daily from './Daily'
import Archive from './Archive'
import ClosedForTheYear from './ClosedForTheYear'
import PreviewRound2 from './PreviewRound2'
import { getTodayMST, isClosed, isInArchive } from '../../utils/dateUtils'

const DailyWrapper = () =>
  isClosed() ? <ClosedForTheYear /> : <Daily date={getTodayMST()} />

const ArchiveWrapper = () => {
  const { date } = useParams()
  if (!isInArchive(date)) return <Navigate to="/game/archive" replace />
  return <Daily date={date} />
}

const PreviewWrapper = () => {
  const { date } = useParams()
  return <PreviewRound2 date={date} />
}

const Game = () => (
  <div
    style={{
      minHeight: '100vh',
      background: 'linear-gradient(180deg, #0f172a 0%, #1e293b 100%)',
      padding: '0 0 40px 0',
      margin: '0',
      fontFamily: '"Inter", sans-serif'
    }}>
    <Routes>
      <Route index element={<Navigate to="daily" replace />} />
      <Route path="daily" element={<DailyWrapper />} />
      <Route path="archive" element={<Archive />} />
      <Route path="archive/:date" element={<ArchiveWrapper />} />
      <Route path="preview/:date" element={<PreviewWrapper />} />
    </Routes>
  </div>
)

export default Game
