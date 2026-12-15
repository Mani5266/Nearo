import { Navigate, Route, Routes } from 'react-router-dom'
import { Toaster } from 'sonner'
import { ProtectedRoute } from '@/components/ProtectedRoute'
import { AppLayout } from '@/layouts/AppLayout'
import Login from '@/pages/Login'
import Dashboard from '@/pages/Dashboard'
import NewShoot from '@/pages/NewShoot'
import SearchResults from '@/pages/SearchResults'
import RealtorDirectory from '@/pages/RealtorDirectory'
import ImportExcel from '@/pages/ImportExcel'
import ShootHistory from '@/pages/ShootHistory'
import Settings from '@/pages/Settings'

export default function App() {
  return (
    <>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
          <Route index element={<Dashboard />} />
          <Route path="shoots/new" element={<NewShoot />} />
          <Route path="shoots" element={<ShootHistory />} />
          <Route path="shoots/:id" element={<SearchResults />} />
          <Route path="realtors" element={<RealtorDirectory />} />
          <Route path="import" element={<ImportExcel />} />
          <Route path="settings" element={<Settings />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Toaster position="top-right" richColors />
    </>
  )
}
