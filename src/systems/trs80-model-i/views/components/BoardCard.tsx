import Link from "next/link";
import { viewerHref, type ListedBoard } from "@/systems/trs80-model-i/lib/boards";
import { ExternalAnchor } from "@/systems/trs80-model-i/views/components/Section";

/** One hosted board: what it is, how big, where it comes from, and the way into the viewer. */
export function BoardCard({ board, project }: ListedBoard) {
  return (
    <article className="card-retro flex h-full flex-col p-4">
      <p className="flex flex-wrap items-center gap-2 text-xs uppercase tracking-wider text-text-muted">
        {board.role}
        {board.preferred && <span className="rounded bg-retro-amber/15 px-1.5 py-0.5 normal-case tracking-normal text-retro-amber-text">Preferred</span>}
      </p>
      <h3 className="mt-1 text-base font-medium text-text-primary">{project.title}</h3>
      {project.revision && <p className="text-sm text-text-secondary">Rev {project.revision}</p>}
      <p className="mt-2 text-xs text-text-muted">{project.statsLine}</p>
      <p className="mt-1 break-all text-xs">
        {project.source.href ? <ExternalAnchor href={project.source.href}>{project.source.label}</ExternalAnchor> : <span className="text-text-muted">{project.source.label}</span>}
      </p>
      <div className="mt-auto pt-4">
        {/* Every card says the same, so the name adds which board; it starts with the visible words, so voice control finds it by them. */}
        <Link
          href={viewerHref(project.id)}
          aria-label={`Open in the KiCad Viewer: ${project.title}`}
          className="inline-block rounded bg-retro-cyan/15 px-3 py-1.5 text-sm text-retro-cyan transition-colors hover:bg-retro-cyan/25"
        >
          Open in the KiCad Viewer
        </Link>
      </div>
    </article>
  );
}
