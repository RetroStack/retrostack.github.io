import { Metadata } from "next";
import { PlaceholderPage } from "@/core/components/PlaceholderPage";
import { PlayCircleIcon } from "@/core/components/icons/SectionIcons";

export const metadata: Metadata = {
  title: "Game Consoles - RetroStack",
  description: "Classic gaming console projects and hardware replicas.",
};

export default function GameConsolesPage() {
  return (
    <PlaceholderPage
      title="Game Consoles"
      description="Discover our collection of classic gaming console projects, from early home systems to arcade hardware. Each project includes complete schematics and build documentation."
      backLink="/systems"
      backLabel="Back to Systems"
      icon={
        <PlayCircleIcon className="w-16 h-16" />
      }
    />
  );
}
