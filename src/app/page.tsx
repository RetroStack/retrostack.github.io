/**
 * Home Page
 *
 * The main landing page for the RetroStack website. Displays:
 * - Hero section with main value proposition
 * - Systems preview showcasing vintage computer collections (if enabled)
 * - Tools preview highlighting available development tools (if enabled)
 * - Call to action for community engagement
 *
 * This is a server component that composes layout and section
 * components to create the full homepage experience.
 *
 * @module app/page
 */
import { Header } from "@/layout/views/Header";
import { Footer } from "@/layout/views/Footer";
import { Hero } from "@/home/components/Hero";
import { SystemsPreview } from "@/home/components/SystemsPreview";
import { ToolsPreview } from "@/home/components/ToolsPreview";
import { CallToAction } from "@/home/components/CallToAction";
import { NAV_ITEMS } from "@/core/lib/constants";

// Check if sections are enabled in navigation
const isSystemsEnabled = NAV_ITEMS.find((item) => item.label === "Systems")?.enabled ?? false;
const isToolsEnabled = NAV_ITEMS.find((item) => item.label === "Tools")?.enabled ?? false;

export default function Home() {
  return (
    <>
      <Header />
      <main id="main-content">
        <Hero />
        {isSystemsEnabled && <SystemsPreview />}
        {isToolsEnabled && <ToolsPreview />}
        <CallToAction />
      </main>
      <Footer />
    </>
  );
}
