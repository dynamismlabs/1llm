import { NextRequest, NextResponse } from "next/server";
import { getStripe, isStripeConfigured } from "@/lib/billing/stripe";
import {
  isEventProcessed,
  markEventProcessed,
  handleInvoicePaid,
  handleInvoicePaymentFailed,
  handleSubscriptionDeleted,
} from "@/lib/billing/service";

export async function POST(request: NextRequest) {
  if (!isStripeConfigured()) {
    return NextResponse.json(
      { error: "Stripe is not configured" },
      { status: 501 }
    );
  }

  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret) {
    console.error("Missing STRIPE_WEBHOOK_SECRET environment variable");
    return NextResponse.json({ received: true }, { status: 200 });
  }

  const body = await request.text();
  const signature = request.headers.get("stripe-signature");

  if (!signature) {
    return NextResponse.json(
      { error: "Missing stripe-signature header" },
      { status: 400 }
    );
  }

  // Verify webhook signature
  let event;
  try {
    event = getStripe().webhooks.constructEvent(body, signature, webhookSecret);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error(`Webhook signature verification failed: ${message}`);
    return NextResponse.json(
      { error: "Webhook signature verification failed" },
      { status: 400 }
    );
  }

  // Idempotency check: skip if this event was already processed
  const alreadyProcessed = await isEventProcessed(event.id);
  if (alreadyProcessed) {
    return NextResponse.json({ received: true }, { status: 200 });
  }

  // Handle the event
  try {
    switch (event.type) {
      case "invoice.paid":
        await handleInvoicePaid(
          event.data.object as unknown as Record<string, unknown>
        );
        break;

      case "invoice.payment_failed":
        await handleInvoicePaymentFailed(
          event.data.object as unknown as Record<string, unknown>
        );
        break;

      case "customer.subscription.deleted":
        await handleSubscriptionDeleted(
          event.data.object as unknown as Record<string, unknown>
        );
        break;

      default:
        // Unhandled event type — log but don't fail
        console.log(`Unhandled Stripe event type: ${event.type}`);
    }

    // Mark event as processed for idempotency
    await markEventProcessed(event.id, event.type);
  } catch (error) {
    console.error(`Error processing webhook event ${event.id}:`, error);
    // Still return 200 to prevent Stripe from retrying indefinitely.
    // The event is NOT marked as processed, so a retry will attempt
    // processing again.
  }

  return NextResponse.json({ received: true }, { status: 200 });
}
