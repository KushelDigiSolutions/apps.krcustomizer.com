"use client";
import { Badge, Flex } from "@bigcommerce/big-design";
// import { useRouter } from "next/router";
import { useEffect, useState } from "react";
import Header from './header';
import { useSearchParams } from 'next/navigation';
import { useShop } from '../contexts/ShopContext';
import { authenticatedFetch } from '@/lib/clientAuth';
import languageEN from "@/lang/en";
import billingStyles from "../billing/billing.module.css";
import stylesPage from "./dashboard.module.css";

const DEMO_CALENDLY_URL = "https://calendly.com/krcustomizer-sales/30min";

const Index = () => {
  // const router = useRouter();
  const { shop } = useShop();
  const searchParams = useSearchParams();
  const host = searchParams.get('host');
  const billingHref = shop && host ? `/billing?shop=${shop}&host=${host}` : shop ? `/billing?shop=${shop}` : '/billing';
  const [billing, setBilling] = useState<any>(null);

  useEffect(() => {
    if (!shop) return;
    async function initDashboard() {
      try {
        const res = await authenticatedFetch(`/api/billing/status?shop=${encodeURIComponent(shop)}`);
        const json = await res.json();
        if (json?.status) setBilling(json);
      } catch {
        /* ignore billing status failure */
      }
    }
    initDashboard();
  }, [shop]);

  const plan = billing?.plan;
  const planStatus = billing?.planStatus || "pending_quote";

  return (
    <div>
      <Header isActiveMenu="dashboard" />
      <div className={stylesPage.dashboard}>
      <div
        className={billingStyles.dashboardPlanStrip}
        style={{
          padding: "16px 24px",
          borderRadius: "14px",
          border: "1px solid #E5E7EB",
          background: "#FFFFFF",
          boxShadow: "0 4px 18px rgba(17, 24, 39, 0.04)",
          marginBottom: "24px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: "44px",
              height: "44px",
              borderRadius: "12px",
              background: "#F8FAFC",
              border: "1px solid #E5E7EB",
              boxShadow: "0 2px 6px rgba(17, 24, 39, 0.04)",
              color: "#111827",
              flexShrink: 0,
            }}
            aria-hidden="true"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z" />
              <path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z" />
              <path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0" />
              <path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5" />
            </svg>
          </span>
          <div style={{ paddingLeft: "16px", borderLeft: "1px solid #E5E7EB" }}>
            <Flex alignItems="center" flexGap="0.5rem" flexWrap="wrap">
              <strong style={{ fontSize: "16px", color: "#111827", fontWeight: 600, letterSpacing: "-0.01em" }}>
                {planStatus === "active" && plan
                  ? `Active Plan: ${plan.plan_name}`
                  : "Your Customization Journey Starts Here"}
              </strong>
              {billing && plan && (
                <Badge
                  label={planStatus.replace("_", " ").toUpperCase()}
                  variant={
                    planStatus === "active"
                      ? "success"
                      : planStatus === "past_due" || planStatus === "suspended"
                      ? "danger"
                      : "secondary"
                  }
                />
              )}
            </Flex>
            {planStatus === "active" && plan ? (
              <div style={{ fontSize: "13.5px", color: "#374151", marginTop: "3px" }}>
                Products Used: {billing?.usage?.products_used ?? 0} / {plan.max_products ?? "Unlimited"}
                {plan.has_2d ? " · 2D ✓" : ""}
                {plan.has_3d ? " · 3D ✓" : ""}
              </div>
            ) : (
              <div style={{ fontSize: "13.5px", color: "#374151", marginTop: "3px" }}>
                Book a free personalized demo with our team to explore how KR Customizer works for your store.
              </div>
            )}
          </div>
        </div>
        <Flex flexGap="0.65rem" flexWrap="wrap">
          <button
            type="button"
            className="krBtnPrimary"
            onClick={() => window.open(DEMO_CALENDLY_URL, "_blank", "noopener,noreferrer")}
          >
            Book a Demo <span aria-hidden="true">→</span>
          </button>
          {/* <button
            type="button"
            className="krBtnSecondary"
            onClick={() => router.push("/billing")}
          >
            {planStatus === "active" ? "Manage Plan" : "Explore Plans"}
          </button> */}
        </Flex>
      </div>

      <div className={stylesPage.inner_content} style={{ padding: "8px 0 4px" }}>
        <div className={stylesPage.ic_right} style={{ display: "flex", justifyContent: "center", marginBottom: "18px" }}>
          <img
            src="/assets/hero-customizer.png"
            alt="KR Customizer 2D and 3D Product Customizer"
            style={{
              height: "320px",
              width: "auto",
              maxWidth: "100%",
              objectFit: "contain",
              filter: "drop-shadow(0 18px 32px rgba(17, 24, 39, 0.08))",
            }}
          />
        </div>

        <div className={stylesPage.ic_left}>
          <h1
            style={{
              fontSize: "clamp(28px, 3.8vw, 40px)",
              lineHeight: 1.15,
              color: "#111827",
              fontWeight: 700,
              letterSpacing: "-0.025em",
            }}
          >
            Transform Your Products <br />
            Into{" "}
            <span
              style={{
                color: "#111827",
                background: "linear-gradient(180deg, transparent 58%, #FFD400 58%)",
                padding: "0 6px",
                borderRadius: "4px",
              }}
            >
              Personalized Experiences
            </span>
          </h1>
          <p
            style={{
              maxWidth: "680px",
              margin: "14px auto 0",
              fontSize: "15.5px",
              color: "#4B5563",
              lineHeight: 1.6,
              textAlign: "center",
            }}
          >
            Empower your customers to personalize products in real time with interactive 2D and 3D customization. Create engaging shopping experiences that drive customer confidence and boost conversions.
          </p>
        </div>
      </div>

      <div
        style={{
          width: "100%",
          boxSizing: "border-box",
          marginTop: "32px",
          padding: "28px 36px",
          borderRadius: "16px",
          border: "1px solid #E5E7EB",
          background: "#FFFFFF",
          boxShadow: "0 10px 30px rgba(17, 24, 39, 0.05)",
          display: "flex",
          justifyContent: "center",
          textAlign: "left",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "36px",
            flexWrap: "wrap",
            maxWidth: "940px",
            width: "100%",
          }}
        >
          <div className={stylesPage.getStartedVisual}>
            <img
              src="/assets/get-started-laptop.png"
              alt="Get Started with KR Customizer"
              style={{
                width: "210px",
                height: "145px",
                objectFit: "contain",
                filter: "drop-shadow(0 12px 20px rgba(17, 24, 39, 0.12))",
              }}
            />
          </div>

          <div style={{ flex: "1 1 380px", maxWidth: "600px", minWidth: "260px" }}>
            <h2
              style={{
                margin: "0 0 8px 0",
                color: "#111827",
                fontSize: "23px",
                fontWeight: 800,
                letterSpacing: "-0.015em",
              }}
            >
              Get Started with {languageEN?.appDetails?.name || "KR Customizer"}
            </h2>
            <p style={{ margin: "0 0 14px 0", color: "#4B5563", fontSize: "14.5px", lineHeight: 1.6 }}>
              Unlock powerful 2D and 3D product customization features for your store. Book a free walkthrough or connect with our team to see how KR Customizer fits your business.
            </p>
            <p
              style={{
                margin: "0 0 20px 0",
                color: "#374151",
                fontSize: "13.5px",
                display: "flex",
                alignItems: "center",
                gap: "10px",
              }}
            >
              <span
                style={{
                  flexShrink: 0,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: "26px",
                  height: "26px",
                  borderRadius: "7px",
                  background: "#FEF08A",
                  border: "1px solid #FACC15",
                  color: "#111827",
                }}
                aria-hidden="true"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="2" y="4" width="20" height="16" rx="2" />
                  <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                </svg>
              </span>
              <span>
                For more information, contact our {languageEN?.appDetails?.name || "KR Customizer"} team at{" "}
                <a href={`mailto:${languageEN?.appDetails?.email}`} style={{ color: "#111827", fontWeight: 600, textDecoration: "underline", textDecorationColor: "#FFD400", textUnderlineOffset: "3px" }}>
                  {languageEN?.appDetails?.email}
                </a>
                .
              </span>
            </p>
            <Flex justifyContent="flex-start" flexGap="0.75rem" flexWrap="wrap">
              <button
                type="button"
                className="krBtnPrimary"
                onClick={() => window.open(DEMO_CALENDLY_URL, "_blank", "noopener,noreferrer")}
              >
                Book a Free Demo <span aria-hidden="true">→</span>
              </button>
              {/* <button
                type="button"
                className="krBtnSecondary"
                onClick={() => router.push("/billing")}
              >
                View Plans &amp; Pricing
              </button> */}
            </Flex>
          </div>
        </div>
      </div>
    </div>
    </div>
  );
};

export default Index;
