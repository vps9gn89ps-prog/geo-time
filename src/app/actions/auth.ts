'use server'

import { createAdminClient } from '@/lib/supabase/server'
import Stripe from 'stripe'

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
        full_name: 'Business Admin', // Can be customized later
        role: 'admin',
        business_id: business.id
      })

    if (profileError) throw new Error(profileError.message)

    // 3. Create Stripe Checkout Session
    if (!process.env.STRIPE_SECRET_KEY || !process.env.NEXT_PUBLIC_STRIPE_PRICE_ID) {
      console.error('Stripe keys are missing. Skipping checkout redirect and returning to admin.')
      return { success: true, redirect: '/admin' }
    }

    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY)

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: [
        {
          price: process.env.NEXT_PUBLIC_STRIPE_PRICE_ID,
          quantity: 1,
        },
      ],
      mode: 'subscription',
      success_url: `${process.env.NEXT_PUBLIC_SITE_URL}/admin?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${process.env.NEXT_PUBLIC_SITE_URL}/admin`,
      client_reference_id: business.id, // very important for the webhook
      customer_email: email,
    })

    return { success: true, redirect: session.url }

  } catch (err: any) {
    console.error('Error creating business account:', err)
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
    console.error('Error creating employee account:', err)
    return { success: false, error: err.message }
  }
}
