'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { parseCatalogMechanicId } from '@/lib/mechanics/content-block/display-type'

// `catalogId` is a mechanic id, or 'content_block:reading' / 'content_block:video'
// for the two Content Block types — stored as mechanic_id + variant.

export async function addFavoriteMechanic(catalogId: string): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Unauthorized' }

  const { mechanicId, displayType } = parseCatalogMechanicId(catalogId)
  const { error } = await supabase
    .from('tutor_favorite_mechanics')
    .upsert(
      { tutor_id: user.id, mechanic_id: mechanicId, variant: displayType ?? '' },
      { onConflict: 'tutor_id,mechanic_id,variant' },
    )

  if (error) return { error: error.message }
  revalidatePath('/tutor/dashboard')
  return {}
}

export async function removeFavoriteMechanic(catalogId: string): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Unauthorized' }

  const { mechanicId, displayType } = parseCatalogMechanicId(catalogId)
  const { error } = await supabase
    .from('tutor_favorite_mechanics')
    .delete()
    .eq('tutor_id', user.id)
    .eq('mechanic_id', mechanicId)
    .eq('variant', displayType ?? '')

  if (error) return { error: error.message }
  revalidatePath('/tutor/dashboard')
  return {}
}
