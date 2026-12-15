import type { GeocodeCacheEntry, Realtor, RealtorInput } from '@/types'
import { friendlyError, supabase } from '@/lib/supabase'

export async function fetchRealtors(): Promise<Realtor[]> {
  const { data, error } = await supabase.from('realtors').select('*').order('name')
  if (error) throw new Error(friendlyError(error))
  return (data ?? []) as Realtor[]
}

export async function createRealtor(input: RealtorInput): Promise<Realtor> {
  const { data, error } = await supabase.from('realtors').insert(input).select().single()
  if (error) throw new Error(friendlyError(error))
  return data as Realtor
}

export async function updateRealtor(id: string, input: RealtorInput): Promise<Realtor> {
  const { data, error } = await supabase
    .from('realtors')
    .update({ ...input, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single()
  if (error) throw new Error(friendlyError(error))
  return data as Realtor
}

export async function deleteRealtor(id: string): Promise<void> {
  const { error } = await supabase.from('realtors').delete().eq('id', id)
  if (error) throw new Error(friendlyError(error))
}

export type ImportMode = 'add' | 'update' | 'replace'

export async function saveImportedRealtors(inputs: RealtorInput[], mode: ImportMode): Promise<void> {
  if (inputs.length === 0) return
  if (mode === 'replace') {
    const removed = await supabase
      .from('realtors')
      .delete()
      .neq('id', '00000000-0000-0000-0000-000000000000')
    if (removed.error) throw new Error(friendlyError(removed.error))
  }
  const query = supabase.from('realtors')
  const result =
    mode === 'update'
      ? await query.upsert(inputs, { onConflict: 'phone' })
      : await query.insert(inputs)
  if (result.error) throw new Error(friendlyError(result.error))
}

export async function fetchGeocodeCache(): Promise<Map<string, GeocodeCacheEntry>> {
  const { data, error } = await supabase.from('geocode_cache').select('*')
  if (error) throw new Error(friendlyError(error))
  return new Map((data ?? []).map((entry) => [(entry as GeocodeCacheEntry).query, entry as GeocodeCacheEntry]))
}

export async function cacheGeocode(entry: Omit<GeocodeCacheEntry, 'created_at'>): Promise<void> {
  const { error } = await supabase.from('geocode_cache').upsert(entry, { onConflict: 'query' })
  if (error) throw new Error(friendlyError(error))
}

export async function removeAllRealtors(): Promise<void> {
  const { error } = await supabase.from('realtors').delete().neq('id', '00000000-0000-0000-0000-000000000000')
  if (error) throw new Error(friendlyError(error))
}
