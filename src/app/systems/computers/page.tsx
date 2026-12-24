import { Metadata } from "next";
import { PlaceholderPage } from "@/core/components/PlaceholderPage";
import { COMPUTER_PAGES } from "@/systems/lib/systemPages";
import { MonitorIcon } from "@/core/components/icons/OnboardingIcons";

export const metadata: Metadata = {
  title: "Computers - RetroStack",
  description: "Vintage computer replicas including TRS-80, Sorcerer, Apple I, and more classic systems.",
};

export default function ComputersPage() {
  return (
    <PlaceholderPage
      title="Computers"
      description="Explore our vintage computer replicas including the TRS-80, Exidy Sorcerer, Apple I, and other classic systems from the golden age of personal computing."
      backLink="/systems"
      backLabel="Back to Systems"
      subPages={COMPUTER_PAGES}
      icon={
        <MonitorIcon className="w-16 h-16" />
      }
    />
  );
}
