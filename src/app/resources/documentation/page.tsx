import { Metadata } from "next";
import { PlaceholderPage } from "@/core/components/PlaceholderPage";
import { DocumentStackIcon } from "@/core/components/icons/SectionIcons";

export const metadata: Metadata = {
  title: "Documentation - RetroStack",
  description: "Guides, manuals, and tutorials for building and programming vintage computer systems.",
};

export default function DocumentationPage() {
  return (
    <PlaceholderPage
      title="Documentation"
      description="Detailed guides, user manuals, programming references, and tutorials for building and working with vintage computer systems and our open-source projects."
      backLink="/resources"
      backLabel="Back to Resources"
      icon={
        <DocumentStackIcon className="w-16 h-16" />
      }
    />
  );
}
