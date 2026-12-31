// app/api/auth/install/route.ts
import { NextResponse } from "next/server";
import crypto from "crypto";
import { isValidShopDomain } from "@/lib/auth";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const shop = searchParams.get("shop");

  // Enforce strict shop domain validation to prevent open redirects and SSRF
  if (!shop || !isValidShopDomain(shop)) {
    return NextResponse.json(
      { error: "Missing or invalid 'shop' parameter. Must be in the format {shop}.myshopify.com" },
      { status: 400 }
    );
  }

  const scopes = process.env.SHOPIFY_API_SCOPES || "read_products,write_products,read_orders,write_draft_orders";
  const appUrl = process.env.SHOPIFY_APP_URL?.replace(/\/$/, "");
  const redirectUri = `${appUrl}/api/auth/callback`;

  // Cryptographically secure random state to prevent OAuth CSRF
  const state = crypto.randomBytes(16).toString("hex");

  const installUrl = `https://${shop}/admin/oauth/authorize?client_id=${
    process.env.SHOPIFY_API_KEY
  }&scope=${encodeURIComponent(scopes)}&redirect_uri=${encodeURIComponent(
    redirectUri
  )}&state=${state}&grant_options[]=per-user`;

  // Frame breakout HTML required by Shopify embedded apps (App Bridge v4 + user-gesture fallback)
  const html = `<!DOCTYPE html>
<html>
  <head>
    <meta name="shopify-api-key" content="${process.env.SHOPIFY_API_KEY || ""}" />
    <script src="https://cdn.shopify.com/shopifycloud/app-bridge.js"></script>
    <script type="text/javascript">
      (function () {
        var url = ${JSON.stringify(installUrl)};
        try {
          if (window.top === window.self) {
            window.location.href = url;
          } else {
            window.open(url, "_top");
          }
        } catch (e) {
          // User can click the fallback button below if browser blocks automatic top-level redirect
        }
      })();
    </script>
  </head>
  <body style="font-family:sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;background:#f7f8fa;margin:0;">
    <div style="background:#fff;padding:28px 32px;border-radius:14px;border:1px solid #e5e7eb;text-align:center;max-width:420px;box-shadow:0 4px 16px rgba(17,24,39,0.06);">
      <h2 style="margin:0 0 8px;font-size:18px;color:#111827;">Authorize KR Customizer</h2>
      <p style="margin:0 0 18px;font-size:14px;color:#4b5563;">Click below if Shopify authorization does not open automatically.</p>
      <a href="${installUrl}" target="_top" style="display:inline-block;padding:10px 22px;background:#ffd400;color:#111827;border:1.5px solid #111827;border-radius:9999px;font-weight:600;text-decoration:none;font-size:14px;">Continue to Shopify</a>
    </div>
  </body>
</html>`;

  const response = new Response(html, {
    headers: {
      "Content-Type": "text/html",
      // Set secure HTTP-only cookie with state for verification in callback
      "Set-Cookie": `shopify_oauth_state=${state}; Path=/api/auth; HttpOnly; SameSite=Lax; Max-Age=600; ${
        process.env.NODE_ENV === "production" ? "Secure;" : ""
      }`,
    },
  });

  return response;
}
