"use client";

import { formatCount } from "@/core/lib/utils/formatting";
import { formatByteSize } from "@/tools/character-editor/lib/export/multi";
import { PREVIEW_HEX_BYTES, PREVIEW_TEXT_CHARACTERS } from "@/tools/character-editor/lib/export/romExportPreview";
import type { ExportFilePreview as ExportFilePreviewState } from "@/tools/character-editor/views/rom-export/useExportFilePreview";

interface ExportFilePreviewProps {
  state: ExportFilePreviewState;
  /** The name the file is saved under. */
  filename: string;
}

const address = (value: number) => value.toString(16).toUpperCase().padStart(4, "0");

/** How much of a text file is shown: all of it, its first lines, or the start of one long line. */
function textCaption(shown: string, lineCount: number, totalSize: number): string {
  const shownLines = shown.split("\n").length;
  if (shown.length >= totalSize || (shownLines === lineCount && shown.length < PREVIEW_TEXT_CHARACTERS)) return `All ${formatCount(lineCount, "line")}`;
  if (shownLines < lineCount) return `First ${shownLines} of ${formatCount(lineCount, "line")}`;
  return `The start of ${formatCount(lineCount, "line")} (${formatByteSize(totalSize)})`;
}

/**
 * What the file holds, on the wizard's last step: made from the file Download
 * saves, so what is shown is what is saved.
 */
export function ExportFilePreview({ state, filename }: ExportFilePreviewProps) {
  const { preview, imageUrl, building, error, addresses } = state;

  return (
    <div className="space-y-3">
      {error ? (
        <p role="alert" className="text-xs text-red-400">
          {error}
        </p>
      ) : building ? (
        <p className="text-xs text-gray-400">Building the preview...</p>
      ) : preview?.type === "hex" && typeof preview.content === "string" ? (
        <div>
          <pre aria-label={`First bytes of ${filename}`} className="bg-black/30 rounded-lg p-3 text-[11px] leading-relaxed font-mono text-gray-200 overflow-x-auto">
            {preview.content}
          </pre>
          <p className="text-xs text-gray-400 mt-1">
            {(preview.meta?.totalSize ?? 0) > PREVIEW_HEX_BYTES
              ? `First ${PREVIEW_HEX_BYTES} of ${formatCount(preview.meta?.totalSize ?? 0, "byte")}`
              : `All ${formatCount(preview.meta?.totalSize ?? 0, "byte")}`}
          </p>
        </div>
      ) : preview?.type === "files" && typeof preview.content === "string" ? (
        <ul aria-label={`Files in ${filename}`} className="bg-black/30 rounded-lg p-3 space-y-1 text-xs font-mono">
          {preview.content.split("\n").map((line) => {
            const [name, size] = line.split("  ");
            return (
              <li key={name} className="flex justify-between gap-3">
                <span className="text-gray-200 truncate">{name}</span>
                <span className="text-gray-400 shrink-0">{size}</span>
              </li>
            );
          })}
        </ul>
      ) : (preview?.type === "code" || preview?.type === "json") && typeof preview.content === "string" ? (
        <div>
          <pre aria-label={`First lines of ${filename}`} className="bg-black/30 rounded-lg p-3 max-h-80 overflow-auto text-[11px] leading-relaxed font-mono text-gray-200 whitespace-pre-wrap break-all">
            {preview.content}
          </pre>
          <p className="text-xs text-gray-400 mt-1">{textCaption(preview.content, preview.meta?.lineCount ?? 0, preview.meta?.totalSize ?? 0)}</p>
        </div>
      ) : preview?.type === "image" && imageUrl ? (
        <div>
          <div className="bg-black/30 rounded-lg p-3 max-h-80 overflow-auto">
            {/* The file's own picture, at any size: the optimizer has nothing to add to a blob address. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={imageUrl} alt={`Preview of ${filename}`} className="max-w-full mx-auto" style={{ imageRendering: "pixelated" }} />
          </div>
          {preview.meta?.pageCount !== undefined && (
            <p className="text-xs text-gray-400 mt-1">
              {preview.meta.pageCount > 1 ? `Page 1 of ${preview.meta.pageCount}, as it is drawn` : "The page, as it is drawn"}
            </p>
          )}
        </div>
      ) : null}

      {addresses && addresses.length > 0 && (
        <table aria-label="Address map" className="w-full text-xs">
          <thead>
            <tr className="text-left text-gray-400">
              <th scope="col" className="font-medium pb-1">
                In the File
              </th>
              <th scope="col" className="font-medium pb-1">
                Addresses
              </th>
              <th scope="col" className="font-medium pb-1 text-right">
                Size
              </th>
            </tr>
          </thead>
          <tbody>
            {addresses.map((row) => (
              <tr key={row.start} className={row.filler ? "text-gray-400" : "text-gray-200"}>
                <td className="py-0.5">
                  <span className="inline-block w-2 h-3 rounded-sm mr-2 align-middle" style={{ backgroundColor: row.color }} />
                  {row.label}
                </td>
                <td className="py-0.5 font-mono">
                  {address(row.start)} - {address(row.end)}
                </td>
                <td className="py-0.5 font-mono text-right">{formatByteSize(row.size)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
