import Image from "next/image";
import type { ReactNode } from "react";
import { formatAnchor, type Anchor, type Annotation } from "@/tools/schematics/lib/annotations/annotationTypes";
import type { AnchorResolution } from "@/tools/schematics/lib/annotations/resolveAnchors";
import { NetName } from "@/tools/schematics/components/viewer/NetName";
import { NewTabLink } from "@/core/components/NewTabLink";

const KIND_LABELS: Record<Annotation["kind"], string> = { note: "Note", image: "Picture", waveform: "Capture" };

/** One note, picture or capture: its text, anchors and content. */
export function AnnotationCard({
  imageUrl,
  annotation,
  anchors,
  onAnchor,
  resolve,
  children,
}: {
  /** Where a picture of the project's annotations is loaded from; absent when the project keeps none. */
  imageUrl?: (path: string) => string;
  annotation: Annotation;
  /** The anchors to show, with the channel for captures. */
  anchors: { anchor: Anchor; channel?: string }[];
  onAnchor?: (anchor: Anchor) => void;
  /** Finds an anchor in the design. One it does not find is shown as one that cannot be followed, with the reason. */
  resolve?: (anchor: Anchor) => AnchorResolution;
  /** Extra content, such as the scope screen of a capture. */
  children?: ReactNode;
}) {
  const synthetic = annotation.kind !== "note" && annotation.provenance === "synthetic";
  return (
    <article className="space-y-1.5 border-b border-retro-grid/50 px-3 py-2 text-xs">
      <header className="flex flex-wrap items-baseline gap-x-2">
        <span className="text-text-muted">{KIND_LABELS[annotation.kind]}</span>
        <h3 className="font-medium text-text-primary">{annotation.title}</h3>
        {annotation.date && <span className="text-text-muted">{annotation.date}</span>}
        {synthetic && <span className="rounded bg-retro-amber/20 px-1 text-retro-amber-text">synthetic</span>}
      </header>
      {annotation.text && <p className="whitespace-pre-line text-text-secondary">{annotation.text}</p>}
      <div className="flex flex-wrap gap-1">
        {anchors.map(({ anchor, channel }, i) => {
          // An anchor the design no longer has cannot be followed: a click on it did nothing, and nothing said so.
          const resolution = resolve?.(anchor);
          const missing = resolution !== undefined && !resolution.ok ? resolution.reason : undefined;
          return (
            <button
              key={i}
              type="button"
              onClick={onAnchor && (() => onAnchor(anchor))}
              disabled={!onAnchor || missing !== undefined}
              title={missing}
              className="rounded border border-retro-grid px-1.5 font-mono text-text-secondary enabled:hover:border-retro-cyan enabled:hover:text-text-primary"
            >
              {channel && `${channel} → `}
              {"net" in anchor ? <NetName name={anchor.net} /> : formatAnchor(anchor)}
              {missing !== undefined && <span className="font-sans text-text-muted"> (not in the design)</span>}
            </button>
          );
        })}
      </div>
      {annotation.kind === "image" && imageUrl && (
        <NewTabLink href={imageUrl(annotation.image)} className="block">
          {/* 800 × 480 is the SDS1104X-E's screenshot size; the height follows the real picture. */}
          <Image src={imageUrl(annotation.image)} alt={annotation.title} unoptimized width={800} height={480} sizes="26rem" style={{ width: "100%", height: "auto" }} className="rounded border border-retro-grid/50" />
        </NewTabLink>
      )}
      {children}
    </article>
  );
}
