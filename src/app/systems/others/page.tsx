import { Metadata } from "next";
import { PlaceholderPage } from "@/layout/PlaceholderPage";
import { FlaskIcon } from "@/core/components/icons/SectionIcons";

export const metadata: Metadata = {
  title: "Other Systems",
  description: "Mechanical calculators, peripheral devices, and other vintage computing artifacts.",
  // A Coming Soon page: it keeps its route, and stays out of the index until there is something here.
  robots: { index: false },
};

export default function OthersPage() {
  return (
    <PlaceholderPage
      title="Other Systems"
      description="Explore mechanical calculators, vintage peripheral devices, and other computing artifacts that shaped the history of technology."
      backLink="/systems"
      backLabel="Back to Systems"
      titleColor="amber"
      icon={
        <FlaskIcon className="w-16 h-16" />
      }
    />
  );
}
