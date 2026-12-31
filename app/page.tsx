// app/page.tsx
import React from "react";
import { redirect } from "next/navigation";
import prisma from "@/lib/prisma";
import { ensureSessionTable } from "@/lib/session";
import DashboardUI from "./components/dashboard";

export default async function Home({
  searchParams,
}: {
  searchParams?: Record<string, string>;
}) {
  const shop = searchParams?.shop;
  const host = searchParams?.host;

  // 🧭 If no `shop` param → show static default dashboard page
  if (!shop) {
    return (
      <DashboardUI />
    );
  }

  // 🧭 If `shop` param exists → check installation status
  let existingSession = null;
  try {
    await ensureSessionTable();
    existingSession = await prisma?.session?.findUnique({ where: { shop } });
  } catch (err) {
    console.error("Home session lookup failed:", err);
  }

  const hostQuery = host ? `&host=${encodeURIComponent(host)}` : "";

  if (existingSession) {
    // Shop already installed → go to dashboard
    return redirect(`/dashboard?shop=${encodeURIComponent(shop)}${hostQuery}`);
  }

  // Shop not installed → go to install flow
  return redirect(`/api/auth/install?shop=${encodeURIComponent(shop)}${hostQuery}`);
}
