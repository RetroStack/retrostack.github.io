import { Metadata } from "next";
import { PlaceholderPage } from "@/layout/PlaceholderPage";
import { OpenBookIcon } from "@/core/components/icons/SectionIcons";

export const metadata: Metadata = {
  title: "Trainer Boards",
  description: "Trainer boards for learning digital electronics and computer architecture: the KIM-1, AIM-65, MicroProfessor, and more.",
  // A Coming Soon page: it keeps its route, and stays out of the index until there is something here.
  robots: { index: false },
};

export default function TrainerBoardsPage() {
  return (
    <PlaceholderPage
      title="Trainer Boards"
      description="Educational trainer boards for learning digital electronics and computer architecture: the KIM-1, AIM-65, MicroProfessor, and more."
      backLink="/systems"
      backLabel="Back to Systems"
      titleColor="amber"
      icon={
        <OpenBookIcon className="w-16 h-16" />
      }
    />
  );
}
