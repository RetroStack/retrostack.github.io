"use client";

import { useState } from "react";
import { encodingAdapters } from "@/tools/ide/lib/tape-converter/encoding-adapters";
import { INPUT_FORMATS, REFERENCE_CLOCKS } from "@/tools/ide/lib/tape-converter/constants";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b border-retro-grid/50">
      <button
        onClick={() => setOpen(!open)}
        className="w-full text-left px-3 py-2 text-xs text-text-muted hover:text-text-secondary flex items-center gap-2"
      >
        <span className="text-text-muted">{open ? "▾" : "▸"}</span>
        {title}
      </button>
      {open && <div className="px-3 pb-3">{children}</div>}
    </div>
  );
}

export default function FormatReference() {
  return (
    <div className="rounded-lg border border-retro-grid/50 bg-retro-navy/50">
      <h2 className="text-sm font-semibold text-text-secondary px-4 py-3 border-b border-retro-grid/50">
        Format Reference
      </h2>

      <Section title={`Supported Input Formats (${INPUT_FORMATS.length})`}>
        <table className="w-full text-xs">
          <thead>
            <tr className="text-text-muted">
              <th className="text-left py-1">Format</th>
              <th className="text-left py-1">Extension</th>
              <th className="text-left py-1">Systems</th>
            </tr>
          </thead>
          <tbody className="text-text-muted">
            {INPUT_FORMATS.map(({ format, extensions, systems }) => (
              <tr key={format}>
                <td className="py-0.5">{format}</td>
                <td>{extensions}</td>
                <td>{systems}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>

      <Section title="Supported Encodings (16)">
        <table className="w-full text-xs">
          <thead>
            <tr className="text-text-muted">
              <th className="text-left py-1">Encoding</th>
              <th className="text-left py-1">System</th>
              <th className="text-left py-1">Method</th>
            </tr>
          </thead>
          <tbody className="text-text-muted">
            {encodingAdapters.map((a) => (
              <tr key={a.id}>
                <td className="py-0.5">{a.name}</td>
                <td>{a.system}</td>
                <td className="font-mono" style={{ fontSize: "10px" }}>{a.method}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>

      <Section title="System Clock Reference">
        <table className="w-full text-xs">
          <thead>
            <tr className="text-text-muted">
              <th className="text-left py-1">System</th>
              <th className="text-right py-1">Clock (Hz)</th>
            </tr>
          </thead>
          <tbody className="text-text-muted">
            {Object.entries(REFERENCE_CLOCKS).map(([id, { clockHz, system }]) => (
              <tr key={id}>
                <td className="py-0.5">{system}</td>
                <td className="text-right font-mono">{clockHz.toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>
    </div>
  );
}
