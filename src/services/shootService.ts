import type { AvailabilityStatus, Shoot, ShootInput, ShootRealtorStatus } from '@/types'
import { friendlyError, supabase } from '@/lib/supabase'

export async function fetchShoots(): Promise<Shoot[]> {
  const { data, error } = await supabase.from('shoots').select('*').order('created_at', { ascending: false })
  if (error) throw new Error(friendlyError(error))
  return (data ?? []) as Shoot[]
}

export async function fetchShoot(id: string): Promise<Shoot> {
  const { data, error } = await supabase.from('shoots').select('*').eq('id', id).single()
  if (error) throw new Error(friendlyError(error))
  return data as Shoot
}

export async function createShoot(input: ShootInput): Promise<Shoot> {
  const { data, error } = await supabase.from('shoots').insert(input).select().single()
  if (error) throw new Error(friendlyError(error))
  return data as Shoot
}

export async function deleteShoot(id: string): Promise<void> {
  const { error } = await supabase.from('shoots').delete().eq('id', id)
  if (error) throw new Error(friendlyError(error))
}

export async function fetchAllStatuses(): Promise<ShootRealtorStatus[]> {
  const { data, error } = await supabase.from('shoot_realtor_status').select('*')
  if (error) throw new Error(friendlyError(error))
  return (data ?? []) as ShootRealtorStatus[]
}

export async function fetchStatuses(shootId: string): Promise<ShootRealtorStatus[]> {
  const { data, error } = await supabase.from('shoot_realtor_status').select('*').eq('shoot_id', shootId)
  if (error) throw new Error(friendlyError(error))
  return (data ?? []) as ShootRealtorStatus[]
}

export async function saveStatus(input: {
  shoot_id: string
  realtor_id: string
  status: AvailabilityStatus
  notes: string
}): Promise<void> {
  const { error } = await supabase.from('shoot_realtor_status').upsert(
    {
      shoot_id: input.shoot_id,
      realtor_id: input.realtor_id,
      status: input.status,
      notes: input.notes || null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'shoot_id,realtor_id' },
  )
  if (error) throw new Error(friendlyError(error))
}
