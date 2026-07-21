'use server'

import { createAdminClient } from '@/lib/supabase/server'

export async function createBusinessAccount(userId: string, email: string, businessName: string, address: string, lat: number, lng: number) {
  const supabaseAdmin = await createAdminClient()

  try {
    // 1. Insert into businesses
    const { data: business, error: businessError } = await supabaseAdmin
      .from('businesses')
      .insert({
        name: businessName,
        address,
        latitude: lat,
        longitude: lng,
        work_radius_meters: 300,
        billing_type: 'invoice'
      })
      .select('id')
      .single()

    if (businessError) throw new Error(businessError.message)

    // 2. Insert into profiles
    const { error: profileError } = await supabaseAdmin
      .from('profiles')
      .insert({
        id: userId,
        email,
        full_name: 'Business Admin',
        role: 'admin',
        business_id: business.id
      })

    if (profileError) throw new Error(profileError.message)

    return { success: true, redirect: '/admin' }

  } catch (err: any) {
    return { success: false, error: err.message }
  }
}

export async function createEmployeeAccount(userId: string, email: string, fullName: string, inviteCode: string) {
  const supabaseAdmin = await createAdminClient()

  try {
    // 1. Validate invite code
    const { data: invite, error: inviteError } = await supabaseAdmin
      .from('invite_codes')
      .select('*')
      .eq('code', inviteCode)
      .eq('used', false)
      .single()

    if (inviteError || !invite) {
      throw new Error('Invalid or expired invite code.')
    }

    if (new Date(invite.expires_at) < new Date()) {
      throw new Error('Invite code has expired.')
    }

    // 2. Insert into employees
    const { error: empError } = await supabaseAdmin
      .from('employees')
      .insert({
        id: userId, // Keep same ID as auth for simplicity, or omit and let UUID generate. Let's use auth userId.
        business_id: invite.business_id,
        email,
        full_name: fullName,
      })

    if (empError) throw new Error(empError.message)

    // 3. Insert into profiles
    const { error: profileError } = await supabaseAdmin
      .from('profiles')
      .insert({
        id: userId,
        email,
        full_name: fullName,
        role: 'employee',
        business_id: invite.business_id
      })

    if (profileError) throw new Error(profileError.message)

    // 4. Mark invite code as used
    await supabaseAdmin
      .from('invite_codes')
      .update({ used: true })
      .eq('id', invite.id)

    return { success: true, redirect: '/dashboard' }

  } catch (err: any) {
    return { success: false, error: err.message }
  }
}
