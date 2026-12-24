import { Metadata } from "next";
import { PlaceholderPage } from "@/core/components/PlaceholderPage";
import { NAV_ITEMS } from "@/core/lib/constants";
import { MicrochipIcon } from "@/core/components/icons/TechIcons";

export const metadata: Metadata = {
  title: "Systems - RetroStack",
  description: "Explore our collection of vintage computer replicas, game consoles, SDKs, and trainer boards.",
};

// Get enabled sub-pages from NAV_ITEMS
const systemsNav = NAV_ITEMS.find((item) => item.label === "Systems");
const enabledSubPages =
  systemsNav?.children
    ?.filter((child) => child.enabled)
    .map((child) => ({
      label: child.label,
      href: child.href,
      description: child.description,
    })) ?? [];

export default function SystemsPage() {
  return (
    <PlaceholderPage
      title="Systems"
      description="Browse our collection of vintage computer systems, game consoles, development kits, and educational trainer boards. Each system includes detailed documentation, schematics, and build guides."
      backLink="/"
      backLabel="Back to Home"
      subPages={enabledSubPages}
      icon={
        <MicrochipIcon className="w-16 h-16" />
      }
    />
  );
}
