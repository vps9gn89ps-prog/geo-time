'use server'

import Stripe from 'stripe'
import { redirect } from 'next/navigation'

export async function createCheckoutSession(businessId: string, email: string) {
  if (!process.env.STRIPE_SECRET_KEY || !process.env.NEXT_PUBLIC_STRIPE_PRICE_ID) {
    throw new Error('Stripe is not configured.')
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
    client_reference_id: businessId,
    customer_email: email,
  })

  if (session.url) {
    redirect(session.url)
  }
}
