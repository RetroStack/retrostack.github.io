import { Metadata } from "next";
import { PlaceholderPage } from "@/layout/PlaceholderPage";
import { PlayCircleIcon } from "@/core/components/icons/SectionIcons";

export const metadata: Metadata = {
  title: "Game Consoles",
  description: "Classic gaming console projects and hardware replicas.",
  // A Coming Soon page: it keeps its route, and stays out of the index until there is something here.
  robots: { index: false },
};

export default function GameConsolesPage() {
  return (
    <PlaceholderPage
      title="Game Consoles"
      description="Discover our collection of classic gaming console projects, from early home systems to arcade hardware. Each project includes complete schematics and build documentation."
      backLink="/systems"
      backLabel="Back to Systems"
      titleColor="amber"
      icon={
        <PlayCircleIcon className="w-16 h-16" />
      }
    />
  );
}
