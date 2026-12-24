import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ErrorBoundary } from "@/core/components/ErrorBoundary";
import { entryHasBoard, projectDisplayTitle } from "@/tools/schematics/lib/kicad/bundle/bundleFormat";
import { findHostedProject } from "@/tools/schematics/lib/library/projectItems";
import { readProjectIndex } from "@/tools/schematics/lib/readProjectIndex";
import { Page as ProjectView } from "@/tools/schematics/views/project/Page";

// Static export: every hosted project gets its page at build time, nothing at runtime.
export const dynamicParams = false;

export function generateStaticParams() {
  return readProjectIndex().projects.map((project) => ({ projectId: project.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ projectId: string }> }): Promise<Metadata> {
  const { projectId } = await params;
  const project = findHostedProject(readProjectIndex(), projectId);
  if (!project) return { title: "KiCad Project - RetroStack" };
  const title = projectDisplayTitle(project);
  const parts = entryHasBoard(project) ? "schematic and PCB" : "schematic";
  return {
    title: `${title} - KiCad Viewer - RetroStack`,
    description: `The ${parts} of ${title}${project.revision ? ` (Rev ${project.revision})` : ""}, cross-probed in the browser.`,
  };
}

export default async function ProjectPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const project = findHostedProject(readProjectIndex(), projectId);
  if (!project) notFound();
  return (
    <ErrorBoundary title="Viewer Error" message="The KiCad Viewer could not show this project.">
      <ProjectView projectId={project.id} title={projectDisplayTitle(project)} />
    </ErrorBoundary>
  );
}
