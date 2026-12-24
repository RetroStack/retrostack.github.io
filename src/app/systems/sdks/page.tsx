import { Metadata } from "next";
import { PlaceholderPage } from "@/core/components/PlaceholderPage";
import { TerminalIcon } from "@/core/components/icons/TechIcons";

export const metadata: Metadata = {
  title: "SDKs - RetroStack",
  description: "Software development kits for vintage computing platforms.",
};

export default function SDKsPage() {
  return (
    <PlaceholderPage
      title="SDKs"
      description="Software development kits designed for vintage computing platforms. Build software for classic systems using modern development tools and workflows."
      backLink="/systems"
      backLabel="Back to Systems"
      icon={
        <TerminalIcon className="w-16 h-16" />
      }
    />
  );
}
