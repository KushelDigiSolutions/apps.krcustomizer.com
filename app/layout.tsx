"use client";
import "./globals.css";
import React, { Suspense, useEffect } from "react";
import { AppProvider } from "@shopify/polaris";
import { theme as defaultTheme } from "@bigcommerce/big-design-theme";
import { ThemeProvider } from "styled-components";
import "@shopify/polaris/build/esm/styles.css";
import enTranslations from "@shopify/polaris/locales/en.json";
import NextProgressBar from "./components/nextProgress";
import { ShopProvider } from "./contexts/ShopContext";
import AppBridgeProvider from "./providers/AppBridgeProvider";

function InnerProviders({ children }: { children?: React.ReactNode }) {
  useEffect(() => {
    const tagPrimaryButtons = () => {
      document.querySelectorAll("button.bd-button").forEach((el) => {
        const btn = el as HTMLElement;
        if (btn.dataset.krPrimary || btn.dataset.krStroke) return;
        const label = (btn.textContent || "").trim().toLowerCase();
        if (label === "search") {
          btn.dataset.krStroke = "1";
          return;
        }
        const bg = window.getComputedStyle(btn).backgroundColor;
        if (bg === "rgb(17, 24, 39)" || bg === "rgb(31, 41, 55)" || bg === "rgb(60, 100, 244)") {
          btn.dataset.krPrimary = "1";
        }
      });
    };
    tagPrimaryButtons();
    const observer = new MutationObserver(tagPrimaryButtons);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);

  const customTheme = {
    ...defaultTheme,
    colors: {
      ...defaultTheme.colors,
      primary: "#111827",
      primary60: "#1F2937",
      primary50: "#374151",
      primary40: "#4B5563",
      primary30: "#6B7280",
      primary20: "#FDE047",
      primary10: "#fefce8",
    },
  };

  return (
    <ThemeProvider theme={customTheme}>
      <AppBridgeProvider>
        <ShopProvider>{children}</ShopProvider>
      </AppBridgeProvider>
    </ThemeProvider>
  );
}

export default function RootLayout({ children }: { children?: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta name="shopify-api-key" content={process.env.NEXT_PUBLIC_SHOPIFY_API_KEY} />
        <script src="https://cdn.shopify.com/shopifycloud/app-bridge.js"></script>
      </head>
      <body>
        <NextProgressBar />
        <AppProvider i18n={enTranslations}>
          <Suspense fallback={<div>Loading Shopify app...</div>}>
            <InnerProviders>
              <div className="container">{children}</div>
            </InnerProviders>
          </Suspense>
        </AppProvider>
      </body>
    </html>
  );
}
