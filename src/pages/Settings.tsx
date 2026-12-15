import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { useAuth } from '@/hooks/useAuth'
import { isSupabaseConfigured, OSM_ATTRIBUTION } from '@/lib/supabase'

const GEOCODER = import.meta.env.VITE_GEOCODER_URL || 'https://nominatim.openstreetmap.org/search'

export default function Settings() {
  const { user, signOut } = useAuth()

  const [mode, setMode] = useState<'add' | 'update' | 'replace'>('add')

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <p className="eyebrow">System</p>
        <h1 className="mt-1 text-3xl">Settings</h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Account</CardTitle>
          <CardDescription>Nearo is restricted to administrator accounts created in Supabase.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-xs text-muted-foreground">Signed in as</div>
              <div className="font-medium">{user?.email ?? 'Unknown'}</div>
            </div>
            <Button variant="outline" onClick={() => void signOut()}>Sign out</Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>System status</CardTitle>
          <CardDescription>No credentials or secrets are stored in this browser bundle.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <span className="text-sm">Supabase connection</span>
            <Badge variant={isSupabaseConfigured ? 'success' : 'destructive'}>{isSupabaseConfigured ? 'Configured' : 'Not configured'}</Badge>
          </div>
          <Separator />
          <div className="space-y-1 text-sm">
            <div className="font-medium">Geocoding provider</div>
            <div className="break-all text-xs text-muted-foreground">{GEOCODER}</div>
            <p className="text-xs text-muted-foreground">Limited, sequential use only. Results are cached. {OSM_ATTRIBUTION}</p>
          </div>
          <Separator />
          <div className="space-y-1 text-sm">
            <div className="font-medium">Distance method</div>
            <div className="text-xs text-muted-foreground">Haversine formula, Earth radius 6371 km. Straight-line distance, not road distance.</div>
          </div>
          <Separator />
          <div className="space-y-1 text-sm">
            <div className="font-medium">Import mode</div>
            <div className="text-xs text-muted-foreground">{mode === 'add' ? 'Add new records' : mode === 'update' ? 'Update by phone' : 'Replace entire directory'}</div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Import mode default</CardTitle>
          <CardDescription>Default mode when importing Excel files</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Select value={mode} onValueChange={(value) => setMode(value as 'add' | 'update' | 'replace')}>
            <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="add">Add new records</SelectItem>
              <SelectItem value="update">Update by phone / external ID</SelectItem>
              <SelectItem value="replace">Replace entire directory</SelectItem>
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

    </div>
  )
}
