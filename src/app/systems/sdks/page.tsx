import { Metadata } from "next";
import { PlaceholderPage } from "@/layout/PlaceholderPage";
import { TerminalIcon } from "@/core/components/icons/TechIcons";

export const metadata: Metadata = {
  title: "SDKs",
  description: "Software development kits for vintage computing platforms.",
  // A Coming Soon page: it keeps its route, and stays out of the index until there is something here.
  robots: { index: false },
};

export default function SDKsPage() {
  return (
    <PlaceholderPage
      title="SDKs"
      description="Software development kits designed for vintage computing platforms. Build software for classic systems using modern development tools and workflows."
      backLink="/systems"
      backLabel="Back to Systems"
      titleColor="amber"
      icon={
        <TerminalIcon className="w-16 h-16" />
      }
    />
  );
}
