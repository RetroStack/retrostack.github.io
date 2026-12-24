import { Metadata } from "next";
import { PlaceholderPage } from "@/core/components/PlaceholderPage";
import { enabledNavChildren } from "@/core/lib/navGroups";
import { MicrochipIcon } from "@/core/components/icons/TechIcons";

export const metadata: Metadata = {
  title: "Systems - RetroStack",
  description: "Explore our collection of vintage computer replicas, game consoles, SDKs, and trainer boards.",
};

export default function SystemsPage() {
  return (
    <PlaceholderPage
      title="Systems"
      description="Browse our collection of vintage computer systems, game consoles, development kits, and educational trainer boards. Each system includes detailed documentation, schematics, and build guides."
      backLink="/"
      backLabel="Back to Home"
      subPages={enabledNavChildren("Systems")}
      icon={
        <MicrochipIcon className="w-16 h-16" />
      }
    />
  );
}
