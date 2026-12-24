import { Metadata } from "next";
import { PlaceholderPage } from "@/core/components/PlaceholderPage";
import { TOOL_GROUP_LABELS, TOOL_GROUP_ORDER } from "@/core/lib/constants";
import { enabledNavChildren } from "@/core/lib/navGroups";
import { GearIcon } from "@/core/components/icons/EditorIcons";

export const metadata: Metadata = {
  title: "Tools - RetroStack",
  description: "Browser-based development tools for vintage computing.",
};

export default function ToolsPage() {
  return (
    <PlaceholderPage
      title="Tools"
      description="A suite of browser-based development tools for working with vintage hardware and software."
      backLink="/"
      backLabel="Back to Home"
      subPages={enabledNavChildren("Tools")}
      groupOrder={TOOL_GROUP_ORDER}
      groupLabels={TOOL_GROUP_LABELS}
      icon={
        <GearIcon strokeWidth={1.5} className="w-16 h-16" />
      }
    />
  );
}
