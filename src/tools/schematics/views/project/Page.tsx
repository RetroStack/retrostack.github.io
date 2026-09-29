"use client";

import { useMemo } from "react";
import { ProjectViewer } from "@/tools/schematics/components/viewer/ProjectViewer";
import { hostedReader } from "@/tools/schematics/lib/viewer/projectReader";

/** A hosted project at its own address, /tools/schematics/<id>/, which links keep. */
export function Page({ projectId, title }: { projectId: string; title: string }) {
  const reader = useMemo(() => hostedReader(projectId), [projectId]);
  return <ProjectViewer reader={reader} name={title} />;
}
