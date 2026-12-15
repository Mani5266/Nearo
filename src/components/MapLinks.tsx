import { Globe2, MapPin } from 'lucide-react'
import { OSM_ATTRIBUTION } from '@/lib/supabase'
import { cn } from '@/lib/utils'

interface MapLinksProps {
  latitude: number
  longitude: number
  label?: string
  compact?: boolean
  className?: string
}

export function MapLinks({ latitude, longitude, label = 'Open Location', compact = false, className }: MapLinksProps) {
  const googleUrl = `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`
  const osmUrl = `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=17/${latitude}/${longitude}`

  if (compact) {
    return (
      <div className={cn('flex items-center gap-1.5', className)}>
        <a
          href={googleUrl}
          target="_blank"
          rel="noopener noreferrer"
          title={`${label} in Google Maps`}
          aria-label={`${label} in Google Maps`}
          className="inline-flex h-8 w-8 items-center justify-center rounded-md border bg-card text-muted-foreground transition-colors hover:border-primary hover:text-primary"
        >
          <MapPin className="h-4 w-4" />
        </a>
        <a
          href={osmUrl}
          target="_blank"
          rel="noopener noreferrer"
          title={`${label} in OpenStreetMap`}
          aria-label={`${label} in OpenStreetMap`}
          className="inline-flex h-8 w-8 items-center justify-center rounded-md border bg-card text-muted-foreground transition-colors hover:border-primary hover:text-primary"
        >
          <Globe2 className="h-4 w-4" />
        </a>
      </div>
    )
  }

  return (
    <div className={cn('flex flex-wrap items-center gap-4', className)}>
      <a href={googleUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
        <MapPin className="h-4 w-4" /> {label} in Google Maps
      </a>
      <a href={osmUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
        <Globe2 className="h-4 w-4" /> {label} in OpenStreetMap
      </a>
      <span className="w-full text-xs text-muted-foreground">{OSM_ATTRIBUTION}</span>
    </div>
  )
}
