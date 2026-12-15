import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  BarChart3,
  FileSpreadsheet,
  History,
  LogOut,
  Menu,
  PlusCircle,
  Settings,
  Users,
} from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/useAuth'
import { isSupabaseConfigured } from '@/lib/supabase'
import { cn } from '@/lib/utils'

const NAV = [
  { to: '/', label: 'Dashboard', icon: BarChart3, end: true },
  { to: '/shoots/new', label: 'New Shoot', icon: PlusCircle, end: false },
  { to: '/realtors', label: 'Reelster Directory', icon: Users, end: false },
  { to: '/import', label: 'Import Excel', icon: FileSpreadsheet, end: false },
  { to: '/shoots', label: 'Shoot History', icon: History, end: true },
  { to: '/settings', label: 'Settings', icon: Settings, end: false },
]

function NavItems({ onNavigate, dark = false }: { onNavigate?: () => void; dark?: boolean }) {
  return (
    <nav className="space-y-1">
      {NAV.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          onClick={onNavigate}
          className={({ isActive }) =>
            cn(
              'flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors',
              dark
                ? isActive
                  ? 'bg-teal-400/15 text-teal-200'
                  : 'text-slate-400 hover:bg-white/5 hover:text-white'
                : isActive
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:bg-accent hover:text-foreground',
            )
          }
        >
          <Icon className="h-4 w-4" /> {label}
        </NavLink>
      ))}
    </nav>
  )
}

export function AppLayout() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)

  const handleSignOut = async () => {
    await signOut()
    navigate('/login', { replace: true })
  }

  return (
    <div className="min-h-screen bg-background">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col border-r border-white/10 bg-[#0B1220] px-4 py-6 text-slate-200 md:flex">
        <div className="mb-10 px-3">
          <div className="text-2xl font-extrabold tracking-tight text-white">Nearo<span className="text-teal-400">.</span></div>
          <div className="mt-2 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">Field operations</div>
        </div>
        <NavItems dark />
        <div className="mt-auto border-t border-white/10 pt-4">
          <div className="mb-2 truncate px-3 text-xs text-slate-400" title={user?.email ?? ''}>
            {user?.email ?? 'Signed in'}
          </div>
          <Button variant="ghost" size="sm" className="w-full justify-start text-slate-300 hover:bg-white/5 hover:text-white" onClick={handleSignOut}>
            <LogOut className="h-4 w-4" /> Sign out
          </Button>
        </div>
      </aside>

      <div className="md:pl-60">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b bg-card/95 px-4 py-3 backdrop-blur md:hidden">
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon" onClick={() => setMobileOpen((value) => !value)} aria-label="Toggle menu">
              <Menu className="h-5 w-5" />
            </Button>
            <span className="text-xl font-extrabold tracking-tight">Nearo<span className="text-primary">.</span></span>
          </div>
          <Button variant="ghost" size="icon" onClick={handleSignOut} aria-label="Sign out">
            <LogOut className="h-4 w-4" />
          </Button>
        </header>
        {mobileOpen && (
          <div className="border-b bg-card px-4 py-3 md:hidden">
            <NavItems onNavigate={() => setMobileOpen(false)} />
          </div>
        )}

        <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:py-8">
          {!isSupabaseConfigured && (
            <div className="mb-5 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
              <strong>Setup required:</strong> copy <code>.env.example</code> to <code>.env</code> and add your Supabase project URL and anon key, then run the SQL migration. See README.md.
            </div>
          )}
          <Outlet />
        </main>
      </div>
    </div>
  )
}
