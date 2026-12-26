"use client";

import React, { useRef, useState } from "react";
import { SingleSelectDropdown } from "@/core/components/SingleSelectDropdown";
import { errorMessage } from "@/core/lib/errors";
import { formatCount } from "@/core/lib/utils/formatting";
import { WAFER_KILOBYTES, downloadWafer, ejectWafer, loadWafer, newWafer } from "@/tools/ide/lib/peripheral-actions";
import { readFileBytes, reportFileReadError } from "@/tools/ide/lib/read-file";
import { useToastStore } from "@/tools/ide/store/toast-store";
import { useWaferStore } from "@/tools/ide/store/wafer-store";

const SIZE_OPTIONS = WAFER_KILOBYTES.map((kilobytes) => ({ value: String(kilobytes), label: `${kilobytes} KB` }));

/** A wafer's length as the panel says it: in kilobytes where it is a whole number of them. */
const sizeOf = (bytes: number) => (bytes % 1024 === 0 ? `${bytes / 1024} KB` : formatCount(bytes, "byte"));

/**
 * The Stringy Floppy's drive: the wafer it holds, and the buttons that put
 * one in, make a blank one, give it back as a file and take it out.
 */
export default function StringyFloppyPanel() {
  const fileName = useWaferStore((s) => s.fileName);
  const length = useWaferStore((s) => s.length);
  const writeProtected = useWaferStore((s) => s.writeProtected);
  const [kilobytes, setKilobytes] = useState<number>(16);
  const fileInputRef = useRef<HTMLInputElement>(null);

  /** The machine's reason, where it refuses: the drive is not plugged in, or holds nothing. */
  const say = (what: string) => (e: unknown) => useToastStore.getState().addToast(`${what}: ${errorMessage(e)}`, "error");

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    readFileBytes(file).then((data) => loadWafer(file.name, data).catch(say("The wafer was not loaded")), reportFileReadError);
    e.target.value = "";
  };

  const btnClass =
    "px-2 py-0.5 rounded text-xs font-mono bg-retro-grid/30 border border-retro-grid/50 text-text-secondary hover:bg-retro-grid/50 disabled:opacity-30 disabled:cursor-not-allowed";

  return (
    <div className="h-full overflow-auto bg-retro-navy/50 p-3 text-xs">
      <div role="group" aria-label="Wafer in the drive" className="flex items-center gap-2 font-mono">
        <span className={fileName ? "text-text-primary truncate" : "text-text-muted italic"}>{fileName ?? "No wafer"}</span>
        {fileName && <span className="text-text-muted shrink-0">{sizeOf(length)}</span>}
        {fileName && writeProtected && <span className="text-status-warn shrink-0">write-protected</span>}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1">
        <button className={btnClass} onClick={() => fileInputRef.current?.click()}>
          Load
        </button>
        <button className={btnClass} onClick={() => void newWafer(kilobytes).catch(say("The wafer was not made"))}>
          New Wafer
        </button>
        <SingleSelectDropdown
          value={String(kilobytes)}
          onChange={(value) => setKilobytes(Number(value))}
          options={SIZE_OPTIONS}
          preserveOrder
          ariaLabel="New wafer size"
          className="w-24"
        />
        <button className={btnClass} disabled={!fileName} onClick={() => void downloadWafer()} title="Download the wafer as it is now, with what the program wrote to it">
          Download
        </button>
        <button className={btnClass} disabled={!fileName} onClick={() => void ejectWafer().catch(say("The wafer was not ejected"))}>
          Eject
        </button>
        <input ref={fileInputRef} type="file" aria-label="Wafer file" className="hidden" onChange={handleFile} />
      </div>
      <p className="mt-3 text-[10px] text-text-muted">
        A simplified drive: a program works it through port F8 for status and commands and port F9 for data. The Exatron unit&apos;s own ROM does not run on it.
      </p>
    </div>
  );
}
