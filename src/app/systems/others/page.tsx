import { Metadata } from "next";
import { PlaceholderPage } from "@/core/components/PlaceholderPage";
import { FlaskIcon } from "@/core/components/icons/SectionIcons";

export const metadata: Metadata = {
  title: "Other Systems - RetroStack",
  description: "Mechanical calculators, peripheral devices, and other vintage computing artifacts.",
};

export default function OthersPage() {
  return (
    <PlaceholderPage
      title="Other Systems"
      description="Explore mechanical calculators, vintage peripheral devices, and other computing artifacts that shaped the history of technology."
      backLink="/systems"
      backLabel="Back to Systems"
      icon={
        <FlaskIcon className="w-16 h-16" />
      }
    />
  );
}
