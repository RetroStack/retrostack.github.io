import { Metadata } from "next";
import { PlaceholderPage } from "@/layout/PlaceholderPage";
import { DocumentStackIcon } from "@/core/components/icons/SectionIcons";

export const metadata: Metadata = {
  title: "Documentation",
  description: "Guides, manuals, and tutorials for building and programming vintage computer systems.",
  // A Coming Soon page: it keeps its route, and stays out of the index until there is something here.
  robots: { index: false },
};

export default function DocumentationPage() {
  return (
    <PlaceholderPage
      title="Documentation"
      description="Detailed guides, user manuals, programming references, and tutorials for building and working with vintage computer systems and our open-source projects."
      backLink="/resources"
      backLabel="Back to Resources"
      titleColor="amber"
      icon={
        <DocumentStackIcon className="w-16 h-16" />
      }
    />
  );
}
