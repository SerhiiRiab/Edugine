'use server'

// Live lesson tips (117): each host's own settings — all tips off, and the
// tips they hid for good. Own profile only (the user's client + RLS
// profiles_update_own, and .eq('id', me)); keys are checked against
// HOST_TIPS, at most 100. Before 117 the columns don't exist: reads fall back
// to the defaults, writes return an error and change nothing.

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { cleanHiddenTips, isHostTipKey, MAX_HIDDEN_HOST_TIPS, type HostTipPrefs } from '@/lib/host-tips'

type Result = { ok: true; prefs: HostTipPrefs } | { ok: false; error: string }

async function me() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  return { supabase, userId: user?.id ?? null }
}

/** The signed-in user's tip settings; defaults when missing (or before 117). */
export async function loadHostTipPrefs(): Promise<HostTipPrefs> {
  const { supabase, userId } = await me()
  if (!userId) return { off: false, hidden: [] }
  const { data, error } = await supabase
    .from('profiles')
    .select('host_tips_off, host_tips_hidden')
    .eq('id', userId)
    .maybeSingle()
  if (error || !data) return { off: false, hidden: [] }
  return { off: data.host_tips_off === true, hidden: cleanHiddenTips(data.host_tips_hidden) }
}

async function save(update: { host_tips_off?: boolean; host_tips_hidden?: string[] }): Promise<Result> {
  const { supabase, userId } = await me()
  if (!userId) return { ok: false, error: 'Not signed in' }
  const { data, error } = await supabase
    .from('profiles')
    .update(update)
    .eq('id', userId)
    .select('host_tips_off, host_tips_hidden')
    .maybeSingle()
  if (error || !data) return { ok: false, error: 'Could not save the tip settings' }
  revalidatePath('/tutor/settings')
  return { ok: true, prefs: { off: data.host_tips_off === true, hidden: cleanHiddenTips(data.host_tips_hidden) } }
}

/** «Show tips when an activity starts» on / off. */
export async function setHostTipsOff(off: boolean): Promise<Result> {
  if (typeof off !== 'boolean') return { ok: false, error: 'Invalid value' }
  return save({ host_tips_off: off })
}

/** «Don't show again» for one tip. */
export async function hideHostTip(key: string): Promise<Result> {
  if (typeof key !== 'string' || !isHostTipKey(key)) return { ok: false, error: 'Unknown tip' }
  const current = await loadHostTipPrefs()
  if (current.hidden.includes(key)) return { ok: true, prefs: current }
  if (current.hidden.length >= MAX_HIDDEN_HOST_TIPS) return { ok: false, error: 'Too many hidden tips' }
  return save({ host_tips_hidden: [...current.hidden, key] })
}

/** «Show all tips again»: clears the hidden list and turns tips on. */
export async function resetHostTips(): Promise<Result> {
  return save({ host_tips_off: false, host_tips_hidden: [] })
}
