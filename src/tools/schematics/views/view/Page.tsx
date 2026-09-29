"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useFileSystem } from "@/core/vfs/hooks/useFileSystem";
import { stripExtension } from "@/core/vfs/lib/path";
import { ProjectViewer } from "@/tools/schematics/components/viewer/ProjectViewer";
import { readerForDocument } from "@/tools/schematics/lib/storage/projectDocument";
import { PROJECT_EXTENSION, readProjectFile } from "@/tools/schematics/lib/storage/projectFiles";
import type { ProjectReader } from "@/tools/schematics/lib/viewer/loadProject";

type FileState = { status: "reading" } | { status: "ready"; reader: ProjectReader; name: string } | { status: "problem"; message: string };

/** Where a hosted project lives, keeping the viewer's parameters and dropping the file's. */
function hostedAddress(projectId: string, search: string): string {
  const params = new URLSearchParams(search);
  params.delete("file");
  const query = params.toString();
  return `/tools/schematics/${projectId}/${query ? `?${query}` : ""}`;
}

/**
 * A project file from this browser's file system, as Files opens it: /tools/schematics/view/?file=<id>.
 * A built-in's file moves on to the project's own address; an imported project opens here.
 */
export function Page() {
  const router = useRouter();
  const searchParams = useSearchParams();
  // Read once: the viewer rewrites the query as the view changes, and Next.js hands those writes back here.
  const [fileId] = useState(() => searchParams.get("file"));
  const { fs, error } = useFileSystem();
  const [state, setState] = useState<FileState>({ status: "reading" });

  useEffect(() => {
    if (!fs) return;
    let cancelled = false;
    const missing = "This project file is not in this browser's files. It may have been deleted, or saved in another browser.";
    const read = fileId && fs.statById(fileId) ? readProjectFile(fs, fileId) : Promise.reject(new Error(missing));
    read.then(
      ({ node, document }) => {
        if (cancelled) return;
        if (document.bundle.location === "hosted") router.replace(hostedAddress(document.bundle.projectId, window.location.search));
        else setState({ status: "ready", reader: readerForDocument(document), name: stripExtension(node.name, PROJECT_EXTENSION) });
      },
      (caught: unknown) => {
        if (!cancelled) setState({ status: "problem", message: caught instanceof Error ? caught.message : String(caught) });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [fs, fileId, router]);

  const problem = error ? error.message : state.status === "problem" ? state.message : undefined;
  return (
    <ProjectViewer
      reader={state.status === "ready" ? state.reader : undefined}
      name={state.status === "ready" ? state.name : "KiCad project"}
      identity={fileId ? `file=${encodeURIComponent(fileId)}` : undefined}
      problem={
        problem && (
          <>
            <p>{problem}</p>
            <p className="mt-3">
              <Link href="/tools/schematics" className="text-retro-cyan hover:underline">
                Back to the projects
              </Link>
            </p>
          </>
        )
      }
    />
  );
}
