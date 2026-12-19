'use server'

// Live lesson guide (117): each host's own «Show what to do in live lessons»
// (`profiles.host_tips_off`). Own profile only (the user's client + RLS
// profiles_update_own, and .eq('id', me)). Before 117 the column doesn't
// exist: reads fall back to the default (on), writes return an error.
// (`host_tips_hidden` from 117 is no longer used.)

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import type { HostTipPrefs } from '@/lib/host-tips'

type Result = { ok: true; prefs: HostTipPrefs } | { ok: false; error: string }

async function me() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  return { supabase, userId: user?.id ?? null }
}

/** The signed-in user's tip settings; defaults when missing (or before 117). */
export async function loadHostTipPrefs(): Promise<HostTipPrefs> {
  const { supabase, userId } = await me()
  if (!userId) return { off: false }
  const { data, error } = await supabase
    .from('profiles')
    .select('host_tips_off')
    .eq('id', userId)
    .maybeSingle()
  if (error || !data) return { off: false }
  return { off: data.host_tips_off === true }
}

async function save(update: { host_tips_off: boolean }): Promise<Result> {
  const { supabase, userId } = await me()
  if (!userId) return { ok: false, error: 'Not signed in' }
  const { data, error } = await supabase
    .from('profiles')
    .update(update)
    .eq('id', userId)
    .select('host_tips_off')
    .maybeSingle()
  if (error || !data) return { ok: false, error: 'Could not save the tip settings' }
  revalidatePath('/tutor/settings')
  return { ok: true, prefs: { off: data.host_tips_off === true } }
}

/** «Show what to do in live lessons» on / off. */
export async function setHostTipsOff(off: boolean): Promise<Result> {
  if (typeof off !== 'boolean') return { ok: false, error: 'Invalid value' }
  return save({ host_tips_off: off })
}
