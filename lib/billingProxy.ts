import { NextRequest, NextResponse } from "next/server";
import { verifyShopifySessionToken, isValidShopDomain } from "./auth";
import { getValidSession } from "./session";

export const BACKEND_URL =
  process.env.BACKEND_URL ||
  process.env.NEXT_PUBLIC_BACKEND_URL ||
  "https://backend.krcustomizer.com";

export async function resolveShopifyBillingContext(request: NextRequest, bodyShop?: string) {
  const url = new URL(request.url);
  const shop = bodyShop || url.searchParams.get("shop") || "";

  if (!shop || !isValidShopDomain(shop)) {
    return {
      error: NextResponse.json(
        { status: false, message: "Invalid or missing Shopify shop domain" },
        { status: 400 }
      ),
    };
  }

  const authResult = verifyShopifySessionToken(request, shop);
  if (!authResult.isValid && process.env.NODE_ENV === "production") {
    return {
      error: NextResponse.json(
        { status: false, message: "Unauthorized: Invalid or missing Shopify session token" },
        { status: 401 }
      ),
    };
  }

  const session = await getValidSession(shop);
  if (!session && process.env.NODE_ENV === "production") {
    return {
      error: NextResponse.json(
        { status: false, message: "Store session not found" },
        { status: 401 }
      ),
    };
  }

  return { shop };
}

export async function proxyBillingPost(request: NextRequest, backendPath: string) {
  try {
    const body = await request.json().catch(() => ({}));
    const ctx = await resolveShopifyBillingContext(request, body?.shop || body?.store_identifier);
    if ("error" in ctx) return ctx.error;

    const response = await fetch(`${BACKEND_URL}${backendPath}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...body,
        platform: "shopify",
        store_identifier: ctx.shop,
      }),
    });
    const data = await response.json();
    return NextResponse.json(data, { status: response.status });
  } catch (error: any) {
    return NextResponse.json(
      { status: false, message: error?.message || "Billing request failed" },
      { status: 500 }
    );
  }
}
