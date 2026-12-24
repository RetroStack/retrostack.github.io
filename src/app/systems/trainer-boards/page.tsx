import { Metadata } from "next";
import { PlaceholderPage } from "@/core/components/PlaceholderPage";
import { OpenBookIcon } from "@/core/components/icons/SectionIcons";

export const metadata: Metadata = {
  title: "Trainer Boards - RetroStack",
  description:
    "Educational trainer boards including BitStack DigiTrainer and DigiMind for learning digital electronics.",
};

export default function TrainerBoardsPage() {
  return (
    <PlaceholderPage
      title="Trainer Boards"
      description="Educational trainer boards for learning digital electronics and computer architecture. Includes the BitStack series: DigiTrainer for basic logic, and DigiMind for advanced CPU concepts."
      backLink="/systems"
      backLabel="Back to Systems"
      icon={
        <OpenBookIcon className="w-16 h-16" />
      }
    />
  );
}
