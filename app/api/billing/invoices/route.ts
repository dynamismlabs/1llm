import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { getInvoices } from "@/lib/billing/service";

export async function GET(request: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const searchParams = request.nextUrl.searchParams;
  const limitParam = searchParams.get("limit");
  const limit = limitParam ? Math.min(Math.max(parseInt(limitParam, 10), 1), 100) : 12;

  if (limitParam && isNaN(limit)) {
    return NextResponse.json(
      { error: "limit must be a valid number" },
      { status: 422 }
    );
  }

  try {
    const invoices = await getInvoices(session.user.id, limit);
    return NextResponse.json({ invoices });
  } catch (error) {
    console.error("Failed to get invoices:", error);
    return NextResponse.json(
      { error: "Failed to retrieve invoices" },
      { status: 500 }
    );
  }
}
