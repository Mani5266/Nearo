import { Navigate, useLocation } from 'react-router-dom'
import { LoaderCircle } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { session, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center gap-2 text-muted-foreground">
        <LoaderCircle className="h-5 w-5 animate-spin" /> Loading Nearo…
      </div>
    )
  }
  if (!session) return <Navigate to="/login" state={{ from: location }} replace />
  return <>{children}</>
}
