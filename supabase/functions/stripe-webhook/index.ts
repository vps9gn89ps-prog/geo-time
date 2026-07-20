import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3"
import Stripe from "https://esm.sh/stripe@14.18.0"

const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY') as string, {
  apiVersion: '2023-10-16',
  httpClient: Stripe.createFetchHttpClient(),
})

const cryptoProvider = Stripe.createSubtleCryptoProvider()

serve(async (request) => {
  const signature = request.headers.get("Stripe-Signature")
  
  if (!signature) {
    return new Response("No signature", { status: 400 })
  }

  const webhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET") as string
  const body = await request.text()
  
  let event
  try {
    event = await stripe.webhooks.constructEventAsync(
      body,
      signature,
      webhookSecret,
      undefined,
      cryptoProvider
    )
  } catch (err: any) {
    console.error(`Webhook signature verification failed: ${err.message}`)
    return new Response(err.message, { status: 400 })
  }

  // Initialize Supabase Admin Client
  const supabaseAdmin = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  )

  try {
    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object as Stripe.Checkout.Session
        // The business_id should be passed in the checkout session client reference id or metadata
        const businessId = session.client_reference_id
        const customerId = session.customer as string
        const subscriptionId = session.subscription as string

        if (businessId) {
          await supabaseAdmin
            .from('businesses')
            .update({
              stripe_customer_id: customerId,
              subscription_id: subscriptionId,
              subscription_status: 'active'
            })
            .eq('id', businessId)
        }
        break;
      }
      case 'customer.subscription.updated':
      case 'customer.subscription.deleted': {
        const subscription = event.data.object as Stripe.Subscription
        const status = subscription.status === 'active' ? 'active' : 
                       subscription.status === 'canceled' ? 'cancelled' : 'inactive'

        await supabaseAdmin
          .from('businesses')
          .update({
            subscription_status: status
          })
          .eq('subscription_id', subscription.id)
        break;
      }
    }
  } catch (error) {
    console.error(error)
    return new Response("Webhook handler failed", { status: 500 })
  }

  return new Response(JSON.stringify({ received: true }), { status: 200 })
})
