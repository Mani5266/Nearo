import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ErrorBanner } from '@/components/ErrorBanner'
import { createRealtor, updateRealtor } from '@/services/realtorService'
import { hasValidCoordinates, isValidPhone, parseCoordinate } from '@/lib/validation'
import type { Realtor } from '@/types'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  realtor: Realtor | null
  onSaved: () => void
}

export function RealtorFormDialog({ open, onOpenChange, realtor, onSaved }: Props) {
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState('')
  const [latitude, setLatitude] = useState('')
  const [longitude, setLongitude] = useState('')
  const [isActive, setIsActive] = useState(true)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setName(realtor?.name ?? '')
    setPhone(realtor?.phone ?? '')
    setAddress(realtor?.address ?? '')
    setLatitude(realtor?.latitude?.toString() ?? '')
    setLongitude(realtor?.longitude?.toString() ?? '')
    setIsActive(realtor?.is_active ?? true)
    setError('')
  }, [open, realtor])

  const handleSave = async () => {
    if (!name.trim() || !isValidPhone(phone)) {
      setError('Name and a valid phone number are required.')
      return
    }
    const lat = parseCoordinate(latitude)
    const lng = parseCoordinate(longitude)
    if ((latitude || longitude) && !hasValidCoordinates(lat, lng)) {
      setError('Enter both latitude (-90 to 90) and longitude (-180 to 180).')
      return
    }
    setSaving(true)
    setError('')
    try {
      const input = {
        name: name.trim(),
        phone: phone.trim(),
        address: address.trim() || null,
        latitude: lat,
        longitude: lng,
        is_active: isActive,
        external_id: realtor?.external_id ?? null,
      }
      if (realtor) await updateRealtor(realtor.id, input)
      else await createRealtor(input)
      toast.success(realtor ? 'Realtor updated.' : 'Realtor added.')
      onSaved()
      onOpenChange(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the realtor.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{realtor ? 'Edit realtor' : 'Add realtor'}</DialogTitle>
          <DialogDescription>Coordinates are required before a realtor appears in proximity results.</DialogDescription>
        </DialogHeader>
        <ErrorBanner message={error} />
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="realtor-name">Name</Label>
            <Input id="realtor-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Realtor A" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="realtor-phone">Phone</Label>
            <Input id="realtor-phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="9876543210" />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="realtor-address">Address</Label>
            <Input id="realtor-address" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Madhapur, Hyderabad" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="realtor-lat">Latitude</Label>
            <Input id="realtor-lat" value={latitude} onChange={(e) => setLatitude(e.target.value)} placeholder="17.3850" inputMode="decimal" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="realtor-lng">Longitude</Label>
            <Input id="realtor-lng" value={longitude} onChange={(e) => setLongitude(e.target.value)} placeholder="78.4867" inputMode="decimal" />
          </div>
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="h-4 w-4 rounded border-input" />
            Active (include in searches)
          </label>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleSave} disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
