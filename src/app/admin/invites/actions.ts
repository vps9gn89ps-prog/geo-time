'use server'

import { createAdminClient, createClient } from '@/lib/supabase/server'

type ActionResult<T = undefined> =
  | { success: true; data: T }
  | { success: false; error: string }

function generateInviteCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let code = 'GEO-'

  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)]
  }

  return code
}

async function getAdminBusinessId() {
  const supabase = await createClient()
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  if (userError || !user) {
    throw new Error('Du behöver logga in igen.')
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('business_id, role')
    .eq('id', user.id)
    .single()

  if (profileError || !profile?.business_id) {
    throw new Error('Kunde inte hitta ditt företag.')
  }

  if (profile.role !== 'admin' && profile.role !== 'super_admin') {
    throw new Error('Du saknar behörighet att skapa inbjudningskoder.')
  }

  return profile.business_id as string
}

export async function createInviteCode(): Promise<ActionResult<{ code: string }>> {
  try {
    const businessId = await getAdminBusinessId()
    const supabaseAdmin = await createAdminClient()
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()

    for (let attempt = 0; attempt < 5; attempt++) {
      const code = generateInviteCode()
      const { error } = await supabaseAdmin.from('invite_codes').insert({
        business_id: businessId,
        code,
        expires_at: expiresAt,
        used: false,
      })

      if (!error) return { success: true, data: { code } }
      if (error.code !== '23505') throw error
    }

    throw new Error('Kunde inte skapa en unik kod. Försök igen.')
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Kunde inte skapa inbjudningskoden.',
    }
  }
}

export async function deleteInviteCode(id: string): Promise<ActionResult> {
  try {
    const businessId = await getAdminBusinessId()
    const supabaseAdmin = await createAdminClient()

    const { error } = await supabaseAdmin
      .from('invite_codes')
      .delete()
      .eq('id', id)
      .eq('business_id', businessId)
      .eq('used', false)

    if (error) throw error

    return { success: true, data: undefined }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Kunde inte ta bort inbjudningskoden.',
    }
  }
}
