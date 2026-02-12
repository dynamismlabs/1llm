import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { getActivityLog } from "@/lib/metering/service";

export async function GET(request: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;
  const searchParams = request.nextUrl.searchParams;

  const page = searchParams.get("page")
    ? parseInt(searchParams.get("page")!, 10)
    : undefined;
  const perPage = searchParams.get("perPage")
    ? parseInt(searchParams.get("perPage")!, 10)
    : undefined;
  const provider = searchParams.get("provider") || undefined;
  const model = searchParams.get("model") || undefined;
  const status = searchParams.get("status") || undefined;
  const startDate = searchParams.get("startDate")
    ? new Date(searchParams.get("startDate")!)
    : undefined;
  const endDate = searchParams.get("endDate")
    ? new Date(searchParams.get("endDate")!)
    : undefined;

  // Validate dates if provided
  if (startDate && isNaN(startDate.getTime())) {
    return NextResponse.json(
      { error: "Invalid startDate format" },
      { status: 422 }
    );
  }
  if (endDate && isNaN(endDate.getTime())) {
    return NextResponse.json(
      { error: "Invalid endDate format" },
      { status: 422 }
    );
  }

  // Validate numeric params
  if (page !== undefined && (isNaN(page) || page < 1)) {
    return NextResponse.json(
      { error: "Page must be a positive integer" },
      { status: 422 }
    );
  }
  if (perPage !== undefined && (isNaN(perPage) || perPage < 1 || perPage > 100)) {
    return NextResponse.json(
      { error: "perPage must be between 1 and 100" },
      { status: 422 }
    );
  }

  const result = await getActivityLog(userId, {
    page,
    perPage,
    provider,
    model,
    status,
    startDate,
    endDate,
  });

  return NextResponse.json(result);
}
