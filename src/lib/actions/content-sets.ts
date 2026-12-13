'use server'

import { createClient, getAuthedUser } from '@/lib/supabase/server'
import { takeItemTag } from '@/lib/item-tags'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { mergeActivityConfig } from '@/lib/activity-config'
import { SWIPE_LABEL_MAX } from '@/lib/swipe-labels'
import {
  CONTENT_BLOCK_ID, contentDisplayTypeFromItems, emptyContentBlockItem, parseCatalogMechanicId,
  type ContentDisplayType,
} from '@/lib/mechanics/content-block/display-type'

// ── Create ───────────────────────────────────────────────────────────────────

export async function createContentSet(
  _prev: { error: string },
  formData: FormData,
): Promise<{ error: string }> {
  const title = (formData.get('title') as string | null)?.trim() ?? ''
  const description = (formData.get('description') as string | null)?.trim() ?? ''
  const language = (formData.get('language') as string | null) ?? 'en'
  // The picker sends a catalog id: 'content_block:reading' / 'content_block:video'
  // are the same mechanic with a preset mode.
  const { mechanicId: mechanic_id, displayType } = parseCatalogMechanicId(
    (formData.get('mechanic_id') as string | null) ?? 'swipe_battle',
  )

  if (!title) return { error: 'Title is required' }
  if (title.length > 100) return { error: 'Title must be 100 characters or less' }
  if (description.length > 500) return { error: 'Description must be 500 characters or less' }

  const supabase = await createClient()
  const user = await getAuthedUser(supabase)
  if (!user) return { error: 'Your session could not be verified — please try again.' }

  const { data: set, error } = await supabase
    .from('content_sets')
    .insert({
      title,
      description: description || null,
      language,
      mechanic_id,
      owner_id: user.id,
    })
    .select('id')
    .single()

  if (error || !set) return { error: error?.message ?? 'Failed to create' }

  // Reading / Video: write the preset item now, so lists and the editor know
  // the type before the first edit. Roll the set back if that fails.
  if (mechanic_id === CONTENT_BLOCK_ID && displayType) {
    const { error: itemError } = await supabase
      .from('content_items')
      .insert({ set_id: set.id, position: 0, data: emptyContentBlockItem(displayType) })
    if (itemError) {
      await supabase.from('content_sets').delete().eq('id', set.id)
      return { error: itemError.message }
    }
  }

  revalidatePath('/tutor/content-sets')
  const lessonId = (formData.get('lessonId') as string | null)?.trim() ?? ''
  if (lessonId) {
    redirect(`/tutor/content-sets/${set.id}/edit?lessonId=${lessonId}`)
  }
  redirect(`/tutor/content-sets/${set.id}/edit?justCreated=1`)
}

// ── Update meta ──────────────────────────────────────────────────────────────

export async function updateContentSet(
  id: string,
  data: { title?: string; description?: string; language?: string },
) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthorized')

  const { error } = await supabase
    .from('content_sets')
    .update(data)
    .eq('id', id)
    .eq('owner_id', user.id)

  if (error) throw new Error(error.message)
  revalidatePath('/tutor/content-sets')
}

// ── Swipe Battle labels ──────────────────────────────────────────────────────
// Saved on the content set (082) so they persist from every editor entry point
// and reach standalone sessions. Blank = '' (never NULL) = use the default.
// Returned rather than thrown: thrown messages are redacted in production.
export async function updateSwipeLabels(
  contentSetId: string,
  labels: { left: string; right: string },
): Promise<{ error?: string }> {
  const supabase = await createClient()
  const user = await getAuthedUser(supabase)
  if (!user) return { error: 'Your session could not be verified — please try again.' }

  const left = labels.left.trim().slice(0, SWIPE_LABEL_MAX)
  const right = labels.right.trim().slice(0, SWIPE_LABEL_MAX)

  const { data: updated, error } = await supabase
    .from('content_sets')
    .update({ swipe_left_label: left, swipe_right_label: right })
    .eq('id', contentSetId)
    .eq('owner_id', user.id)
    .eq('mechanic_id', 'swipe_battle')
    .select('id')
    .maybeSingle()

  if (error || !updated) return { error: 'Failed to save swipe labels' }

  // content_sets is now the single source of truth. Drop the legacy per-activity
  // keys so a label cleared here can't fall back to an old one stored in
  // lesson_activities.config. Merge-remove keeps config an object (never NULL).
  const { data: acts } = await supabase
    .from('lesson_activities')
    .select('id, config')
    .eq('content_set_id', contentSetId)
  for (const act of acts ?? []) {
    const config = act.config as Record<string, unknown> | null
    if (!config || !('leftLabel' in config || 'rightLabel' in config)) continue
    await supabase
      .from('lesson_activities')
      .update({ config: mergeActivityConfig(config, { leftLabel: null, rightLabel: null }) })
      .eq('id', act.id)
  }

  revalidatePath(`/tutor/content-sets/${contentSetId}/edit`)
  return {}
}

// ── Delete ───────────────────────────────────────────────────────────────────

export async function deleteContentSet(id: string): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Unauthorized' }

  // Block if referenced by lesson_activities (ON DELETE RESTRICT)
  const { count: actCount, error: actErr } = await supabase
    .from('lesson_activities')
    .select('id', { count: 'exact', head: true })
    .eq('content_set_id', id)

  if (actErr) return { error: actErr.message }
  if (actCount && actCount > 0) {
    return {
      error: `Cannot delete: this set is used in ${actCount} lesson activit${actCount === 1 ? 'y' : 'ies'}. Remove it from all lessons first.`,
    }
  }

  // Safety net: sessions should be auto-deleted on completion, but check anyway
  // to avoid exposing a raw FK violation if any legacy rows remain.
  const { count: sessCount } = await supabase
    .from('sessions')
    .select('id', { count: 'exact', head: true })
    .eq('set_id', id)

  if (sessCount && sessCount > 0) {
    return {
      error: `Cannot delete: this set is still referenced by ${sessCount} session${sessCount === 1 ? '' : 's'}. They will be cleaned up automatically — try again shortly.`,
    }
  }

  const { error } = await supabase
    .from('content_sets')
    .delete()
    .eq('id', id)
    .eq('owner_id', user.id)

  if (error) return { error: error.message }
  revalidatePath('/tutor/content-sets')
  return {}
}

// ── Duplicate ────────────────────────────────────────────────────────────────

export async function duplicateContentSet(id: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthorized')

  const { data: original, error: fetchErr } = await supabase
    .from('content_sets')
    .select('*, content_items(*)')
    .eq('id', id)
    .eq('owner_id', user.id)
    .single()

  if (fetchErr || !original) throw new Error('Not found')

  const { data: newSet, error: insertErr } = await supabase
    .from('content_sets')
    .insert({
      owner_id: user.id,
      mechanic_id: original.mechanic_id,
      title: `${original.title} (copy)`,
      description: original.description,
      language: (original as { language?: string }).language ?? 'en',
      scene_image_url: (original as { scene_image_url?: string | null }).scene_image_url ?? null,
      swipe_left_label: (original as { swipe_left_label?: string }).swipe_left_label ?? '',
      swipe_right_label: (original as { swipe_right_label?: string }).swipe_right_label ?? '',
      // Origin for admin analytics (080).
      is_copy: true,
      copied_from_set_id: id,
    })
    .select('id')
    .single()

  if (insertErr || !newSet) throw new Error('Failed to duplicate')

  const srcItems = (original.content_items ?? []) as Array<{ position: number; data: unknown; item_code?: string | null; cluster_code?: string | null }>
  if (srcItems.length > 0) {
    await supabase.from('content_items').insert(
      srcItems.map((item) => ({
        set_id: newSet.id,
        position: item.position,
        data: item.data,
        item_code: item.item_code ?? null,
        cluster_code: item.cluster_code ?? null,
      })),
    )
  }

  revalidatePath('/tutor/content-sets')
}

// ── Content items ────────────────────────────────────────────────────────────

export async function createContentItem(
  setId: string,
  data: Record<string, unknown>,
): Promise<{ id: string; position: number; data: Record<string, unknown> }> {
  const supabase = await createClient()

  const { data: existing } = await supabase
    .from('content_items')
    .select('position')
    .eq('set_id', setId)
    .order('position', { ascending: false })
    .limit(1)

  const nextPosition = existing && existing.length > 0 ? existing[0].position + 1 : 0

  const { data: item, error } = await supabase
    .from('content_items')
    .insert({ set_id: setId, position: nextPosition, data })
    .select()
    .single()

  if (error || !item) throw new Error(error?.message ?? 'Failed to create item')
  return item as { id: string; position: number; data: Record<string, unknown> }
}

export async function bulkCreateContentItems(
  setId: string,
  rows: Array<Record<string, unknown>>,
): Promise<{ id: string; position: number; data: Record<string, unknown> }[]> {
  const supabase = await createClient()

  const { data: existing } = await supabase
    .from('content_items')
    .select('position')
    .eq('set_id', setId)
    .order('position', { ascending: false })
    .limit(1)

  const startPosition = existing && existing.length > 0 ? (existing[0].position as number) + 1 : 0

  // A row may carry item_code / cluster_code from a {A7 G3} bulk-import tag
  // (lib/item-tags.ts) — they go to their own columns, not into `data`.
  const insertRows = rows.map((row, i) => {
    const { data, item_code, cluster_code } = takeItemTag(row)
    return {
      set_id: setId,
      position: startPosition + i,
      data,
      ...(item_code ? { item_code } : {}),
      ...(cluster_code ? { cluster_code } : {}),
    }
  })

  const { data: created, error } = await supabase
    .from('content_items')
    .insert(insertRows)
    .select()

  if (error || !created) throw new Error(error?.message ?? 'Bulk insert failed')
  return created as { id: string; position: number; data: Record<string, unknown> }[]
}

export async function updateContentItem(id: string, data: Record<string, unknown>) {
  const supabase = await createClient()
  const { error } = await supabase
    .from('content_items')
    .update({ data })
    .eq('id', id)

  if (error) throw new Error(error.message)
}

export async function deleteContentItem(id: string) {
  const supabase = await createClient()
  const { error } = await supabase
    .from('content_items')
    .delete()
    .eq('id', id)

  if (error) throw new Error(error.message)
}

export async function reorderContentItems(orderedIds: string[]) {
  const supabase = await createClient()
  await Promise.all(
    orderedIds.map((id, index) =>
      supabase.from('content_items').update({ position: index }).eq('id', id),
    ),
  )
}

// ── Paginated list ───────────────────────────────────────────────────────────

export type ContentSetListItem = {
  id: string
  title: string
  description: string | null
  mechanic_id: string
  item_count: number
  updated_at: string
}

export async function fetchContentSets({
  search = '',
  mechanicId = '',
  offset = 0,
  limit = 20,
}: {
  search?: string
  mechanicId?: string
  offset?: number
  limit?: number
} = {}): Promise<{ items: ContentSetListItem[]; hasMore: boolean }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthorized')

  // fetch limit+1 to detect hasMore (.range end is inclusive)
  let query = supabase
    .from('content_sets')
    .select('id, title, description, mechanic_id, updated_at, content_items(id)')
    .eq('owner_id', user.id)
    .order('updated_at', { ascending: false })
    .range(offset, offset + limit)

  if (search.trim()) query = query.ilike('title', `%${search.trim()}%`)
  if (mechanicId) query = query.eq('mechanic_id', mechanicId)

  const { data } = await query
  const rows = data ?? []
  const hasMore = rows.length > limit
  const items = rows.slice(0, limit).map(s => ({
    id: s.id,
    title: s.title,
    description: s.description,
    mechanic_id: s.mechanic_id,
    updated_at: s.updated_at,
    item_count: ((s.content_items ?? []) as { id: string }[]).length,
  }))
  return { items, hasMore }
}

// ── Search ───────────────────────────────────────────────────────────────────

export async function searchContentSets(
  query: string,
): Promise<{ id: string; title: string; mechanic_id: string; item_count: number; display_type: ContentDisplayType | null }[]> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return []

  const { data } = await supabase
    .from('content_sets')
    .select('id, title, mechanic_id, content_items(id, ctype:data->>type)')
    .eq('owner_id', user.id)
    .ilike('title', `%${query}%`)
    .order('created_at', { ascending: false })
    .limit(20)

  return (data ?? []).map((cs) => ({
    id: cs.id,
    title: cs.title,
    mechanic_id: cs.mechanic_id,
    item_count: (cs.content_items as { id: string }[] | null)?.length ?? 0,
    display_type: cs.mechanic_id === CONTENT_BLOCK_ID
      ? contentDisplayTypeFromItems(cs.content_items as { ctype: string | null }[] | null)
      : null,
  }))
}
