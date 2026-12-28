import { Metadata } from "next";
import { PlaceholderPage } from "@/layout/PlaceholderPage";
import { COMPUTER_PAGES } from "@/systems/lib/systemPages";
import { MonitorIcon } from "@/core/components/icons/OnboardingIcons";

export const metadata: Metadata = {
  title: "Computers",
  description: "Vintage computers and RetroStack's replicas of them: the TRS-80 Model I, its hardware, its board revisions and its schematics.",
};

export default function ComputersPage() {
  return (
    <PlaceholderPage
      title="Computers"
      description="Vintage computers from the golden age of personal computing, and our replicas of them. The TRS-80 Model I is the one documented so far."
      backLink="/systems"
      backLabel="Back to Systems"
      titleColor="amber"
      subPages={COMPUTER_PAGES}
      icon={
        <MonitorIcon className="w-16 h-16" />
      }
    />
  );
}
