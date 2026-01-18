import { Metadata } from "next";
import { PlaceholderPage } from "@/components/core/ui/PlaceholderPage";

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
        <svg className="w-16 h-16" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.5}
            d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"
          />
        </svg>
      }
    />
  );
}
