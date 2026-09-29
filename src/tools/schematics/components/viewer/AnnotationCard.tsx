import Image from "next/image";
import type { ReactNode } from "react";
import { formatAnchor, type Anchor, type Annotation } from "@/tools/schematics/lib/annotations/annotationTypes";
import { NetName } from "@/tools/schematics/components/viewer/NetName";

const KIND_LABELS: Record<Annotation["kind"], string> = { note: "Note", image: "Picture", waveform: "Capture" };

/** One note, picture or capture: its text, anchors and content. */
export function AnnotationCard({
  imageUrl,
  annotation,
  anchors,
  onAnchor,
  children,
}: {
  /** Where a picture of the project's annotations is loaded from; absent when the project keeps none. */
  imageUrl?: (path: string) => string;
  annotation: Annotation;
  /** The anchors to show, with the channel for captures. */
  anchors: { anchor: Anchor; channel?: string }[];
  onAnchor?: (anchor: Anchor) => void;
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
        {synthetic && <span className="rounded bg-retro-amber/20 px-1 text-retro-amber">synthetic</span>}
      </header>
      {annotation.text && <p className="whitespace-pre-line text-text-secondary">{annotation.text}</p>}
      <div className="flex flex-wrap gap-1">
        {anchors.map(({ anchor, channel }, i) => (
          <button
            key={i}
            type="button"
            onClick={onAnchor && (() => onAnchor(anchor))}
            disabled={!onAnchor}
            className="rounded border border-retro-grid px-1.5 font-mono text-text-secondary enabled:hover:border-retro-cyan enabled:hover:text-text-primary"
          >
            {channel && `${channel} → `}
            {"net" in anchor ? <NetName name={anchor.net} /> : formatAnchor(anchor)}
          </button>
        ))}
      </div>
      {annotation.kind === "image" && imageUrl && (
        <a href={imageUrl(annotation.image)} target="_blank" rel="noreferrer" className="block">
          {/* 800 × 480 is the SDS1104X-E's screenshot size; the height follows the real picture. */}
          <Image src={imageUrl(annotation.image)} alt={annotation.title} unoptimized width={800} height={480} sizes="26rem" style={{ width: "100%", height: "auto" }} className="rounded border border-retro-grid/50" />
        </a>
      )}
      {children}
    </article>
  );
}
