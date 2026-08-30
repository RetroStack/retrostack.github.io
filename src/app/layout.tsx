/**
 * Root Layout
 *
 * The top-level layout for the entire application. Provides:
 * - Font loading (VT323 for terminal, Press Start 2P for headings, Orbitron for UI)
 * - Global CSS via globals.css
 * - ToastProvider for notifications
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
import { description, title } from "@/core/lib/constants";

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

/**
 * Content Security Policy for the static export.
 *
 * GitHub Pages cannot send response headers, so the policy ships as a meta
 * tag (which is why there is no frame-ancestors: meta CSP ignores it).
 * Emitted only for production builds - `next dev` needs eval for HMR.
 *
 * What the directives accommodate, measured against the built export:
 * - script-src 'unsafe-inline': Next inlines its flight data and this layout
 *   inlines the PWA install-prompt hook. No 'unsafe-eval': neither the app,
 *   the self-hosted Monaco AMD build, nor the emulator worker evaluates
 *   strings.
 * - style-src 'unsafe-inline': next/font and Monaco inject style elements.
 * - worker-src blob:: Monaco bootstraps its language workers from blob URLs;
 *   'self' covers the emulator worker and the service worker.
 * - img-src data: blob:: canvas previews and schematic image decorations.
 * - font-src data:: Monaco's codicon font ships as a data URI in its CSS.
 * - connect-src 'self': keeps exfiltration and remote loads off the table;
 *   everything the site fetches is same-origin.
 */
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "worker-src 'self' blob:",
  "connect-src 'self'",
  "media-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

export const metadata: Metadata = {
  title: title,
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
        <link rel="apple-touch-icon" href="/web-app-manifest-192x192.png" />
        <link rel="manifest" href="/manifest.json" />
        <script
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
            {children}
          </div>
          <ServiceWorkerRegistration />
          <Screensaver />
        </ToastProvider>
      </body>
    </html>
  );
}
