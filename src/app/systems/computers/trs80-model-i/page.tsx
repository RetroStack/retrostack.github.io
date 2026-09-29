import type { Metadata } from "next";
import { MODEL_I_BOARDS, type ListedBoard } from "@/systems/trs80-model-i/lib/boards";
import { Page } from "@/systems/trs80-model-i/views/Page";
import { projectStatsLine } from "@/tools/schematics/lib/library/projectItems";
import { readProjectIndex } from "@/tools/schematics/lib/readProjectIndex";
import { sourceLink } from "@/tools/schematics/lib/sourceLink";

export const metadata: Metadata = {
  title: "TRS-80 Model I - RetroStack",
  description:
    "The TRS-80 Model I's hardware: its memory map, how its parts work, how its board revisions differ, and RetroStack's KiCad replicas of its boards.",
};

/** The page's boards, described by the KiCad Viewer's index at build time. A board it does not host fails the build. */
function listedBoards(): ListedBoard[] {
  const hosted = new Map(readProjectIndex().projects.map((project) => [project.id, project]));
  return MODEL_I_BOARDS.map((board) => {
    const project = hosted.get(board.projectId);
    if (!project) throw new Error(`The KiCad Viewer hosts no project "${board.projectId}".`);
    return {
      board,
      project: {
        id: project.id,
        title: project.title || project.name,
        ...(project.revision && { revision: project.revision }),
        statsLine: projectStatsLine({ stats: project.stats, hasBoard: (project.stats.footprints ?? 0) > 0 }) ?? "",
        source: sourceLink(project.source),
      },
    };
  });
}

export default function Trs80ModelIPage() {
  return <Page boards={listedBoards()} />;
}
