"use client";

import { useState } from "react";
import { encodingAdapters } from "@/tools/ide/lib/tape-converter/encoding-adapters";
import { REFERENCE_CLOCKS } from "@/tools/ide/lib/tape-converter/constants";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b" style={{ borderColor: "#2a2a4a" }}>
      <button
        onClick={() => setOpen(!open)}
        className="w-full text-left px-3 py-2 text-xs text-gray-400 hover:text-gray-300 flex items-center gap-2"
      >
        <span className="text-gray-600">{open ? "▾" : "▸"}</span>
        {title}
      </button>
      {open && <div className="px-3 pb-3">{children}</div>}
    </div>
  );
}

export default function FormatReference() {
  return (
    <div className="rounded-lg border" style={{ background: "#1a1a2e", borderColor: "#2a2a4a" }}>
      <h2 className="text-sm font-semibold text-gray-300 px-4 py-3 border-b" style={{ borderColor: "#2a2a4a" }}>
        Format Reference
      </h2>

      <Section title="Supported Input Formats (9)">
        <table className="w-full text-xs">
          <thead>
            <tr className="text-gray-500">
              <th className="text-left py-1">Format</th>
              <th className="text-left py-1">Extension</th>
              <th className="text-left py-1">Systems</th>
            </tr>
          </thead>
          <tbody className="text-gray-400">
            <tr><td className="py-0.5">TZX</td><td>.tzx</td><td>ZX Spectrum 48K/128K/+2/+3</td></tr>
            <tr><td className="py-0.5">TAP (Spectrum)</td><td>.tap</td><td>ZX Spectrum</td></tr>
            <tr><td className="py-0.5">TAP (Commodore)</td><td>.tap</td><td>C64, VIC-20, C16, Plus/4</td></tr>
            <tr><td className="py-0.5">CAS (Atari/FUJI)</td><td>.cas</td><td>Atari 400/800/XL/XE</td></tr>
            <tr><td className="py-0.5">CAS (MSX/SVI)</td><td>.cas, .svi</td><td>MSX, MSX2, SVI-318/328</td></tr>
            <tr><td className="py-0.5">UEF</td><td>.uef</td><td>BBC Micro, Acorn Electron</td></tr>
            <tr><td className="py-0.5">CSW</td><td>.csw</td><td>Cross-platform</td></tr>
            <tr><td className="py-0.5">WAV</td><td>.wav</td><td>Any (PCM audio)</td></tr>
            <tr><td className="py-0.5">DDP</td><td>.ddp</td><td>Coleco Adam</td></tr>
          </tbody>
        </table>
      </Section>

      <Section title="Supported Encodings (16)">
        <table className="w-full text-xs">
          <thead>
            <tr className="text-gray-500">
              <th className="text-left py-1">Encoding</th>
              <th className="text-left py-1">System</th>
              <th className="text-left py-1">Method</th>
            </tr>
          </thead>
          <tbody className="text-gray-400">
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
            <tr className="text-gray-500">
              <th className="text-left py-1">System</th>
              <th className="text-right py-1">Clock (Hz)</th>
            </tr>
          </thead>
          <tbody className="text-gray-400">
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
