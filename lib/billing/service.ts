import { getStripe } from "@/lib/billing/stripe";
import { db } from "@/lib/db";
import { user, stripeEvents } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

// =============================================================================
// Constants
// =============================================================================

const FREE_TIER_TOKENS = 10_000_000; // 10M tokens/month

// =============================================================================
// Types
// =============================================================================

export interface CurrentBill {
  currentPeriodStart: string;
  currentPeriodEnd: string;
  freeTokensUsed: number;
  freeTokensLimit: number;
  amountDue: number;
  currency: string;
  lineItems: Array<{
    description: string;
    amount: number;
    quantity: number | null;
  }>;
}

export interface PaymentMethodInfo {
  id: string;
  brand: string;
  last4: string;
  expMonth: number;
  expYear: number;
}

export interface InvoiceEntry {
  id: string;
  number: string | null;
  amountDue: number;
  amountPaid: number;
  currency: string;
  status: string | null;
  periodStart: string;
  periodEnd: string;
  pdfUrl: string | null;
  createdAt: string;
}

// =============================================================================
// Customer Management
// =============================================================================

export async function createCustomer(
  userId: string,
  email: string
): Promise<string> {
  // Check if user already has a Stripe customer ID
  const [existingUser] = await db
    .select({ stripeCustomerId: user.stripeCustomerId })
    .from(user)
    .where(eq(user.id, userId));

  if (existingUser?.stripeCustomerId) {
    return existingUser.stripeCustomerId;
  }

  const customer = await getStripe().customers.create({
    email,
    metadata: { userId },
  });

  await db
    .update(user)
    .set({ stripeCustomerId: customer.id })
    .where(eq(user.id, userId));

  return customer.id;
}

// =============================================================================
// Subscription Management
// =============================================================================

export async function createSubscription(userId: string): Promise<string> {
  const priceId = process.env.STRIPE_PRICE_ID;
  if (!priceId) {
    throw new Error("Missing STRIPE_PRICE_ID environment variable");
  }

  const stripeCustomerId = await getStripeCustomerId(userId);

  const subscription = await getStripe().subscriptions.create({
    customer: stripeCustomerId,
    items: [{ price: priceId }],
    payment_behavior: "default_incomplete",
  });

  return subscription.id;
}

// =============================================================================
// Usage Reporting (Stripe Billing Meters)
// =============================================================================

export async function reportUsage(
  stripeCustomerId: string,
  tokenCount: number
): Promise<void> {
  if (tokenCount <= 0) return;

  await getStripe().billing.meterEvents.create({
    event_name: "token_usage",
    payload: {
      stripe_customer_id: stripeCustomerId,
      value: String(tokenCount),
    },
  });
}

// =============================================================================
// Payment Method Management
// =============================================================================

export async function addPaymentMethod(
  userId: string,
  paymentMethodId: string
): Promise<PaymentMethodInfo> {
  const stripeCustomerId = await getStripeCustomerId(userId);

  // Attach the payment method to the customer
  await getStripe().paymentMethods.attach(paymentMethodId, {
    customer: stripeCustomerId,
  });

  // Set as the default payment method
  await getStripe().customers.update(stripeCustomerId, {
    invoice_settings: { default_payment_method: paymentMethodId },
  });

  const pm = await getStripe().paymentMethods.retrieve(paymentMethodId);

  if (!pm.card) {
    throw new Error("Payment method is not a card");
  }

  return {
    id: pm.id,
    brand: pm.card.brand,
    last4: pm.card.last4,
    expMonth: pm.card.exp_month,
    expYear: pm.card.exp_year,
  };
}

export async function getPaymentMethod(
  userId: string
): Promise<PaymentMethodInfo | null> {
  const stripeCustomerId = await getStripeCustomerId(userId);

  const customer = await getStripe().customers.retrieve(stripeCustomerId);

  if (customer.deleted) return null;

  const defaultPmId =
    typeof customer.invoice_settings.default_payment_method === "string"
      ? customer.invoice_settings.default_payment_method
      : customer.invoice_settings.default_payment_method?.id;

  if (!defaultPmId) return null;

  const pm = await getStripe().paymentMethods.retrieve(defaultPmId);

  if (!pm.card) return null;

  return {
    id: pm.id,
    brand: pm.card.brand,
    last4: pm.card.last4,
    expMonth: pm.card.exp_month,
    expYear: pm.card.exp_year,
  };
}

// =============================================================================
// Current Bill / Upcoming Invoice
// =============================================================================

export async function getCurrentBill(userId: string): Promise<CurrentBill> {
  const stripeCustomerId = await getStripeCustomerId(userId);

  // Get user's free tokens used
  const [userData] = await db
    .select({ freeTokensUsed: user.freeTokensUsed })
    .from(user)
    .where(eq(user.id, userId));

  try {
    const upcomingInvoice = await getStripe().invoices.createPreview({
      customer: stripeCustomerId,
    });

    const lineItems = (upcomingInvoice.lines?.data ?? []).map((line: { description?: string | null; amount: number; quantity: number | null }) => ({
      description: line.description ?? "Usage",
      amount: line.amount / 100,
      quantity: line.quantity,
    }));

    return {
      currentPeriodStart: new Date(
        upcomingInvoice.period_start * 1000
      ).toISOString(),
      currentPeriodEnd: new Date(
        upcomingInvoice.period_end * 1000
      ).toISOString(),
      freeTokensUsed: userData?.freeTokensUsed ?? 0,
      freeTokensLimit: FREE_TIER_TOKENS,
      amountDue: upcomingInvoice.amount_due / 100,
      currency: upcomingInvoice.currency,
      lineItems,
    };
  } catch {
    // No upcoming invoice (e.g. no subscription yet)
    const now = new Date();
    const periodStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const periodEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);

    return {
      currentPeriodStart: periodStart.toISOString(),
      currentPeriodEnd: periodEnd.toISOString(),
      freeTokensUsed: userData?.freeTokensUsed ?? 0,
      freeTokensLimit: FREE_TIER_TOKENS,
      amountDue: 0,
      currency: "usd",
      lineItems: [],
    };
  }
}

// =============================================================================
// Invoice History
// =============================================================================

export async function getInvoices(
  userId: string,
  limit: number = 12
): Promise<InvoiceEntry[]> {
  const stripeCustomerId = await getStripeCustomerId(userId);

  const invoices = await getStripe().invoices.list({
    customer: stripeCustomerId,
    limit,
  });

  return invoices.data.map((inv) => ({
    id: inv.id,
    number: inv.number,
    amountDue: inv.amount_due / 100,
    amountPaid: inv.amount_paid / 100,
    currency: inv.currency,
    status: inv.status,
    periodStart: new Date(inv.period_start * 1000).toISOString(),
    periodEnd: new Date(inv.period_end * 1000).toISOString(),
    pdfUrl: inv.invoice_pdf ?? null,
    createdAt: new Date(inv.created * 1000).toISOString(),
  }));
}

// =============================================================================
// Webhook Event Handling
// =============================================================================

export async function isEventProcessed(eventId: string): Promise<boolean> {
  const [existing] = await db
    .select({ eventId: stripeEvents.eventId })
    .from(stripeEvents)
    .where(eq(stripeEvents.eventId, eventId));

  return !!existing;
}

export async function markEventProcessed(
  eventId: string,
  type: string
): Promise<void> {
  await db.insert(stripeEvents).values({
    eventId,
    type,
    processedAt: new Date(),
  });
}

export async function handleInvoicePaid(
  invoice: Record<string, unknown>
): Promise<void> {
  const customerId = invoice.customer as string;
  if (!customerId) return;

  // Reset free tokens used at the start of a new billing cycle
  const [userData] = await db
    .select({ id: user.id })
    .from(user)
    .where(eq(user.stripeCustomerId, customerId));

  if (userData) {
    await db
      .update(user)
      .set({ freeTokensUsed: 0 })
      .where(eq(user.id, userData.id));
  }
}

export async function handleInvoicePaymentFailed(
  invoice: Record<string, unknown>
): Promise<void> {
  const customerId = invoice.customer as string;
  if (!customerId) return;

  // Log the failure. In production, you would also notify the user
  // via email or in-app notification about the failed payment.
  console.error(
    `Payment failed for customer ${customerId}, invoice ${invoice.id}`
  );
}

export async function handleSubscriptionDeleted(
  subscription: Record<string, unknown>
): Promise<void> {
  const customerId = subscription.customer as string;
  if (!customerId) return;

  // When a subscription is deleted, the user reverts to free tier only.
  // No additional action needed since usage reporting will simply stop
  // going through the metered subscription.
  console.warn(`Subscription deleted for customer ${customerId}`);
}

// =============================================================================
// Internal Helpers
// =============================================================================

async function getStripeCustomerId(userId: string): Promise<string> {
  const [userData] = await db
    .select({
      stripeCustomerId: user.stripeCustomerId,
      email: user.email,
    })
    .from(user)
    .where(eq(user.id, userId));

  if (!userData) {
    throw new Error("User not found");
  }

  if (userData.stripeCustomerId) {
    return userData.stripeCustomerId;
  }

  // Auto-create a Stripe customer if none exists
  return createCustomer(userId, userData.email);
}
