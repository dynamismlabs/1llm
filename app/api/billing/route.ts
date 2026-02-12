import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { getCurrentBill } from "@/lib/billing/service";

export async function GET() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const bill = await getCurrentBill(session.user.id);
    return NextResponse.json(bill);
  } catch (error) {
    console.error("Failed to get current bill:", error);
    return NextResponse.json(
      { error: "Failed to retrieve billing information" },
      { status: 500 }
    );
  }
}
