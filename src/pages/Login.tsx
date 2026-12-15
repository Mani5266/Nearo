import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { LoaderCircle, LockKeyhole } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ErrorBanner } from '@/components/ErrorBanner'
import { useAuth } from '@/hooks/useAuth'
import { friendlyError, isSupabaseConfigured, supabase } from '@/lib/supabase'

export default function Login() {
  const { session, loading } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setSubmitting(true)
    setError('')
    const { error: authError } = await supabase.auth.signInWithPassword({ email, password })
    if (authError) setError(friendlyError(authError))
    else toast.success('Signed in.')
    setSubmitting(false)
  }

  if (loading) {
    return <div className="flex min-h-screen items-center justify-center text-muted-foreground"><LoaderCircle className="mr-2 h-5 w-5 animate-spin" /> Loading…</div>
  }
  if (session) return <Navigate to="/" replace />

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-2">
          <p className="eyebrow">Nearo · Field operations</p>
          <CardTitle className="text-3xl">Welcome back</CardTitle>
          <CardDescription>Sign in to find the nearest reelsters for a shoot.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <ErrorBanner message={error} />
            {!isSupabaseConfigured && (
              <ErrorBanner message="Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env and restart the dev server." />
            )}
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="admin@company.com" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input id="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            <Button type="submit" className="w-full" disabled={submitting || !isSupabaseConfigured}>
              {submitting ? 'Signing in…' : 'Sign in'}
            </Button>
            <p className="flex items-start gap-2 text-xs text-muted-foreground">
              <LockKeyhole className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              Accounts are created manually in the Supabase dashboard. Public registration is disabled.
            </p>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
