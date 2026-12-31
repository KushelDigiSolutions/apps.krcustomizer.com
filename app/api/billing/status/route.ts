import { NextRequest, NextResponse } from "next/server";
import { BACKEND_URL, resolveShopifyBillingContext } from "@/lib/billingProxy";

export async function GET(request: NextRequest) {
  try {
    const ctx = await resolveShopifyBillingContext(request);
    if ("error" in ctx) return ctx.error;

    const response = await fetch(
      `${BACKEND_URL}/api/billing/status?platform=shopify&store_identifier=${encodeURIComponent(ctx.shop)}`,
      { cache: "no-store" }
    );
    const data = await response.json();
    return NextResponse.json(data, { status: response.status });
  } catch (error: any) {
    return NextResponse.json(
      { status: false, message: error?.message || "Failed to fetch billing status" },
      { status: 500 }
    );
  }
}
