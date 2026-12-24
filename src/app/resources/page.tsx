import { Metadata } from "next";
import { PlaceholderPage } from "@/core/components/PlaceholderPage";
import { enabledNavChildren } from "@/core/lib/navGroups";
import { OpenBookIcon } from "@/core/components/icons/SectionIcons";

export const metadata: Metadata = {
  title: "Resources - RetroStack",
  description: "Datasheets, documentation, guides, and reference materials for vintage computing.",
};

export default function ResourcesPage() {
  return (
    <PlaceholderPage
      title="Resources"
      description="A collection of datasheets, documentation, guides, and reference materials for vintage computing enthusiasts and hardware builders."
      backLink="/"
      backLabel="Back to Home"
      subPages={enabledNavChildren("Resources")}
      icon={
        <OpenBookIcon className="w-16 h-16" />
      }
    />
  );
}
