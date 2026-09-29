import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ErrorBoundary } from "@/core/components/ErrorBoundary";
import type { ProjectIndexEntry } from "@/tools/schematics/lib/kicad/bundle/bundleFormat";
import { readProjectIndex } from "@/tools/schematics/lib/readProjectIndex";
import { Page as ProjectView } from "@/tools/schematics/views/project/Page";

// Static export: every hosted project gets its page at build time, nothing at runtime.
export const dynamicParams = false;

export function generateStaticParams() {
  return readProjectIndex().projects.map((project) => ({ projectId: project.id }));
}

function findProject(projectId: string): ProjectIndexEntry | undefined {
  return readProjectIndex().projects.find((project) => project.id === projectId);
}

export async function generateMetadata({ params }: { params: Promise<{ projectId: string }> }): Promise<Metadata> {
  const { projectId } = await params;
  const project = findProject(projectId);
  if (!project) return { title: "KiCad Project - RetroStack" };
  const title = project.title || project.name;
  const parts = project.stats.footprints ? "schematic and PCB" : "schematic";
  return {
    title: `${title} - KiCad Viewer - RetroStack`,
    description: `The ${parts} of ${title}${project.revision ? ` (Rev ${project.revision})` : ""}, cross-probed in the browser.`,
  };
}

export default async function ProjectPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const project = findProject(projectId);
  if (!project) notFound();
  return (
    <ErrorBoundary title="Viewer Error" message="The KiCad Viewer could not show this project.">
      <ProjectView projectId={project.id} title={project.title || project.name} />
    </ErrorBoundary>
  );
}
