// app/dashboard/page.tsx
import React from "react";
import { redirect } from "next/navigation";
import { getValidSession } from "@/lib/session";
import { shopifyFetch } from "@/lib/shopifyFetch";
import ClientCheckShop from "../components/clientCheckShop";
import DashboardUI from "../components/dashboard";

export default async function Dashboard(props: {
  searchParams?: Promise<Record<string, string>>;
}) {
  const searchParams = await props.searchParams;
  const shopParam = searchParams?.shop;
  const shop = typeof shopParam === "string" ? shopParam : undefined;
  
  if (!shop) {
    return <ClientCheckShop />;
  }

  //Check if token exists
  const session = await getValidSession(shop);
  if (!session) {
    // Token missing or failed → redirect to install
    return redirect(`/api/auth/install?shop=${encodeURIComponent(shop)}`);
  }

  // Verify token against Shopify REST; redirect to OAuth only on 401
  if (!(process.env.NODE_ENV !== "production" && session.accessToken === "local_dummy_token")) {
    try {
      await shopifyFetch(shop, session.accessToken, "shop.json");
    } catch (err: any) {
      const msg = String(err?.message || "");
      console.error("Shopify fetch error:", msg);
      if (msg.includes("HTTP 401")) {
        return redirect(`/api/auth/install?shop=${encodeURIComponent(shop)}`);
      }
    }
  }

  return (
    <DashboardUI />
  );
}
