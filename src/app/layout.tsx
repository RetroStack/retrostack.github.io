/**
 * Root Layout
 *
 * The top-level layout for the entire application. Provides:
 * - Font loading (VT323 for terminal, Press Start 2P for headings, Orbitron for UI)
 * - Global CSS via globals.css
 * - ToastProvider for notifications
 * - AgentHost, through which every tool serves its features to AI agents
 * - HydrationMarker so end-to-end tests can wait for hydration
 * - SEO metadata
 *
 * All pages inherit from this layout.
 *
 * @module app/layout
 */
import type { Metadata } from "next";
import { SkipLink } from "@/layout/SkipLink";
import { HydrationMarker } from "@/layout/HydrationMarker";
import { VT323, Press_Start_2P, Orbitron } from "next/font/google";
import "./globals.css";
import { ToastProvider } from "@/core/components/toast/ToastProvider";
import { Screensaver } from "@/core/screensaver/Screensaver";
import { ServiceWorkerRegistration } from "@/core/components/ServiceWorkerRegistration";
import { description, title, TITLE_TEMPLATE } from "@/core/lib/constants";
import { CONTENT_SECURITY_POLICY } from "@/core/lib/contentSecurityPolicy";
import { AgentHost } from "@/core/agent/components/AgentHost";

const vt323 = VT323({
  weight: "400",
  variable: "--font-terminal",
  subsets: ["latin"],
  display: "swap",
});

const pressStart2P = Press_Start_2P({
  weight: "400",
  variable: "--font-display",
  subsets: ["latin"],
  display: "swap",
});

const orbitron = Orbitron({
  variable: "--font-ui",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: title, template: TITLE_TEMPLATE },
  description: description,
  keywords: [
    "retro computing",
    "vintage hardware",
    "TRS-80",
    "Apple I",
    "Z80",
    "6502",
    "open source",
    "hardware replicas",
  ],
  authors: [{ name: "RetroStack" }],
  openGraph: {
    title: title,
    description: description,
    type: "website",
    locale: "en_US",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <head>
        {process.env.NODE_ENV === "production" && (
          <meta httpEquiv="Content-Security-Policy" content={CONTENT_SECURITY_POLICY} />
        )}
        <meta name="apple-mobile-web-app-title" content="RetroStack" />
        <meta name="theme-color" content="#0a0a1a" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        {/* The manifest and the touch icon are linked by Next, from manifest.json and apple-icon.png beside this file. Links written here as well put two of each in every page. */}
        {/* The one HTML sink in the app: a constant string, with nothing interpolated into it. */}
        <script
          // eslint-disable-next-line react/no-danger
          dangerouslySetInnerHTML={{
            __html: `
              window.__pwaInstallPrompt = null;
              window.addEventListener('beforeinstallprompt', function(e) {
                e.preventDefault();
                window.__pwaInstallPrompt = e;
              });
            `,
          }}
        />
      </head>
      <body className={`${vt323.variable} ${pressStart2P.variable} ${orbitron.variable} antialiased`}>
        <SkipLink />
        <HydrationMarker />
        <ToastProvider>
          {/*
            A single element the screensaver can mark `inert`, so the app
            behind it leaves the tab order and the accessibility tree. There is
            no wrapper otherwise - `SkipLink`, `HydrationMarker` and the
            provider are siblings under `body`. `display: contents` means it
            adds no box and no visual baseline moves.
          */}
          <div id="app-root" style={{ display: "contents" }}>
            <AgentHost>{children}</AgentHost>
          </div>
          <ServiceWorkerRegistration />
          <Screensaver />
        </ToastProvider>
      </body>
    </html>
  );
}
