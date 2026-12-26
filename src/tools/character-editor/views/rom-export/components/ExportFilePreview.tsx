"use client";

import { formatCount } from "@/core/lib/utils/formatting";
import { formatByteSize } from "@/tools/character-editor/lib/export/multi";
import { PREVIEW_HEX_BYTES } from "@/tools/character-editor/lib/export/romExportPreview";
import type { ExportFilePreview as ExportFilePreviewState } from "@/tools/character-editor/views/rom-export/useExportFilePreview";

interface ExportFilePreviewProps {
  state: ExportFilePreviewState;
  /** The name the file is saved under. */
  filename: string;
}

const address = (value: number) => value.toString(16).toUpperCase().padStart(4, "0");

/**
 * What the file holds, on the wizard's last step: made from the file Download
 * saves, so what is shown is what is saved.
 */
export function ExportFilePreview({ state, filename }: ExportFilePreviewProps) {
  const { preview, building, error, addresses } = state;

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
      ) : (
        <div className="bg-black/30 rounded-lg p-4 text-center">
          <p className="text-sm text-gray-300">{filename}</p>
          <p className="text-xs text-gray-400 mt-1">The Preview panel shows the first set&apos;s characters.</p>
        </div>
      )}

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
