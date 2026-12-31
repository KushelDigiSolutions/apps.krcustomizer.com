import { NextRequest } from "next/server";
import { proxyBillingPost } from "@/lib/billingProxy";

export async function POST(request: NextRequest) {
  return proxyBillingPost(request, "/api/billing/create-razorpay-order");
}
