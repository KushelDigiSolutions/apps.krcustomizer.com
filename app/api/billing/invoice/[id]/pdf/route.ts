import { NextRequest, NextResponse } from "next/server";
import { BACKEND_URL, resolveShopifyBillingContext } from "@/lib/billingProxy";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> | { id: string } }
) {
  try {
    const ctx = await resolveShopifyBillingContext(request);
    if ("error" in ctx) return ctx.error;

    const resolvedParams = await Promise.resolve(context.params);
    const invoiceId = resolvedParams?.id;
    if (!invoiceId) {
      return NextResponse.json({ status: false, message: "Invoice ID is required" }, { status: 400 });
    }

    const response = await fetch(
      `${BACKEND_URL}/api/billing/invoice/${encodeURIComponent(invoiceId)}/pdf`,
      { cache: "no-store" }
    );
    const html = await response.text();
    return new NextResponse(html, {
      status: response.status,
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  } catch (error: any) {
    return NextResponse.json(
      { status: false, message: error?.message || "Failed to load invoice" },
      { status: 500 }
    );
  }
}
