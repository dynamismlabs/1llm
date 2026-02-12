import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { getPaymentMethod, addPaymentMethod } from "@/lib/billing/service";

export async function GET() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const paymentMethod = await getPaymentMethod(session.user.id);
    return NextResponse.json({ paymentMethod });
  } catch (error) {
    console.error("Failed to get payment method:", error);
    return NextResponse.json(
      { error: "Failed to retrieve payment method" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { paymentMethodId?: string };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON body" },
      { status: 422 }
    );
  }

  if (
    !body.paymentMethodId ||
    typeof body.paymentMethodId !== "string" ||
    body.paymentMethodId.trim() === ""
  ) {
    return NextResponse.json(
      { error: "paymentMethodId is required and must be a non-empty string" },
      { status: 422 }
    );
  }

  try {
    const paymentMethod = await addPaymentMethod(
      session.user.id,
      body.paymentMethodId.trim()
    );
    return NextResponse.json({ paymentMethod }, { status: 200 });
  } catch (error) {
    console.error("Failed to add payment method:", error);
    return NextResponse.json(
      { error: "Failed to add payment method" },
      { status: 500 }
    );
  }
}
