'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { isLessonImageUrl, lessonImageOwner, SCENE_IMAGE_MECHANICS } from '@/lib/lesson-images'

// Replacing with an image the tutor just uploaded: it must be in our bucket and
// in their own folder. (Copies keep a source's URL, but they're made in
// duplicateLesson / duplicateContentSet, not here.)
function invalidUrl(url: string | null, userId: string): boolean {
  return url !== null && (!isLessonImageUrl(url) || lessonImageOwner(url) !== userId)
}

// Returned rather than thrown: thrown messages are redacted in production.
export async function updateLessonCover(lessonId: string, url: string | null): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Your session could not be verified — please try again.' }
  if (invalidUrl(url, user.id)) return { error: 'That image could not be used — please upload it again.' }

  const { data: updated, error } = await supabase
    .from('lessons')
    .update({ cover_image_url: url })
    .eq('id', lessonId)
    .eq('owner_id', user.id)
    .select('slug')
    .maybeSingle()

  if (error || !updated) return { error: 'Failed to save the cover image' }
  revalidatePath('/tutor/lessons')
  revalidatePath(`/tutor/lessons/${lessonId}/edit`)
  revalidatePath(`/lessons/${updated.slug ?? lessonId}`)
  return {}
}

export async function updateSceneImage(contentSetId: string, url: string | null): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Your session could not be verified — please try again.' }
  if (invalidUrl(url, user.id)) return { error: 'That image could not be used — please upload it again.' }

  const { data: updated, error } = await supabase
    .from('content_sets')
    .update({ scene_image_url: url })
    .eq('id', contentSetId)
    .eq('owner_id', user.id)
    .in('mechanic_id', [...SCENE_IMAGE_MECHANICS])
    .select('id')
    .maybeSingle()

  if (error || !updated) return { error: 'Failed to save the scene image' }
  revalidatePath(`/tutor/content-sets/${contentSetId}/edit`)
  return {}
}
