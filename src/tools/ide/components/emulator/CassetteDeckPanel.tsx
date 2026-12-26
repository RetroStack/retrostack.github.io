"use client";

import React, { useCallback, useRef } from "react";
import { useCassetteStore } from "@/tools/ide/store/cassette-store";
import { useEmulatorStore } from "@/tools/ide/store/emulator-store";
import { useActionsStore } from "@/tools/ide/store/actions-store";
import { downloadBytes } from "@/core/lib/downloadFile";
import { ejectCassette, loadCassette, rewindCassette, stopCassette } from "@/tools/ide/lib/media-actions";
import { formatDuration } from "@/tools/ide/lib/tape-converter/convert";
import { useToastStore } from "@/tools/ide/store/toast-store";
import { errorMessage } from "@/core/lib/errors";
import { readFileBytes, reportFileReadError } from "@/tools/ide/lib/read-file";
import { CASSETTE_DECK_EXTENSIONS } from "@/tools/ide/lib/tape-converter/constants";
import { useFileDrop } from "@/core/hooks/useFileDrop";

/** SVG reel with rotation based on position */
function Reel({ cx, cy, r, rotation }: { cx: number; cy: number; r: number; rotation: number }) {
  return (
    <g transform={`rotate(${rotation}, ${cx}, ${cy})`}>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="#555" strokeWidth={2} />
      <circle cx={cx} cy={cy} r={r * 0.3} fill="#333" stroke="#555" strokeWidth={1} />
      {/* Spokes */}
      {[0, 60, 120, 180, 240, 300].map((angle) => (
        <line
          key={angle}
          x1={cx}
          y1={cy}
          x2={cx + Math.cos((angle * Math.PI) / 180) * r * 0.85}
          y2={cy + Math.sin((angle * Math.PI) / 180) * r * 0.85}
          stroke="#555"
          strokeWidth={1}
        />
      ))}
    </g>
  );
}

/** The machine's reason, where it cannot do what a button asks. */
const say = (what: string) => (e: unknown) => useToastStore.getState().addToast(`${what}: ${errorMessage(e)}`, "error");
/** Why the machine would not take a tape, in its own words: they name the tape and say what is wrong with it. */
const sayAsGiven = (e: unknown) => useToastStore.getState().addToast(errorMessage(e), "error");

export default function CassetteDeckPanel() {
  const mode = useCassetteStore((s) => s.mode);
  const position = useCassetteStore((s) => s.position);
  const length = useCassetteStore((s) => s.length);
  const clockHz = useCassetteStore((s) => s.clockHz);
  const fileName = useCassetteStore((s) => s.fileName);
  const warnings = useCassetteStore((s) => s.warnings);
  const recordedData = useCassetteStore((s) => s.recordedData);
  const fileInputRef = useRef<HTMLInputElement>(null);
  // Known once a machine has loaded; until then the deck is shown, so nothing flashes at start-up.
  const noInterface = useEmulatorStore((s) => s.loadedMachineId !== null && !s.hasCassette);

  const onLoad = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    readFileBytes(file).then((data) => loadCassette(file.name, data).catch(sayAsGiven), reportFileReadError);
    // Reset input so the same file can be loaded again
    e.target.value = "";
  }, []);

  const handleDropped = useCallback((files: FileList) => {
    const file = files[0]!;
    readFileBytes(file).then((data) => loadCassette(file.name, data).catch(sayAsGiven), reportFileReadError);
  }, []);
  const { dropHandlers } = useFileDrop({ onFiles: handleDropped });

  const handleRecord = useCallback(() => {
    useActionsStore.getState().onCassetteRecord?.();
  }, []);

  const handleStop = useCallback(() => {
    stopCassette().catch(say("The tape was not stopped"));
  }, []);

  const handleRewind = useCallback(() => {
    rewindCassette().catch(say("The tape was not rewound"));
  }, []);

  const handleEject = useCallback(() => {
    ejectCassette();
  }, []);

  // Download recorded data when available
  const handleDownload = useCallback(() => {
    if (!recordedData || recordedData.length === 0) return;
    downloadBytes(recordedData, "recording.cas");
    useCassetteStore.getState().setRecordedData(null);
  }, [recordedData]);

  // Reel rotation proportional to position. A tape at its end stands at its end, however far the clock ran past it.
  const progress = length > 0 ? Math.min(1, position / length) : 0;

  // Where the tape stands and how long it is, as time: both are counted in ticks of the machine's clock.
  const seconds = (ticks: number) => formatDuration(ticks / clockHz);
  const timeText =
    clockHz <= 0 ? null : mode === "recording" ? seconds(position) : length > 0 ? `${seconds(Math.min(position, length))} of ${seconds(length)}` : null;
  const leftRotation = progress * 720;
  const rightRotation = -progress * 720;

  const statusText =
    mode === "recording"
      ? "Recording..."
      : mode === "playing"
        ? `Playing: ${fileName ?? "tape"}`
        : fileName
          ? `Loaded: ${fileName}`
          : "No tape";

  /*
   * The deck opens for every machine, and most have no cassette interface. On
   * those it took a tape, showed it loaded, and nothing ever read it. As the
   * Terminal panel says of a machine with no serial port.
   */
  if (noInterface) {
    return (
      <div className="h-full flex items-center justify-center p-6 text-center" style={{ background: "var(--surface-secondary)" }}>
        <p className="text-xs text-text-muted leading-relaxed">
          This machine has no cassette interface.
          <br />
          The deck plays and records tapes for machines that have one, such as the TRS-80 Model I and the Apple I.
        </p>
      </div>
    );
  }

  const btnClass = "px-2 py-1 rounded text-xs font-mono bg-retro-grid/30 border border-retro-grid/50 text-text-secondary hover:bg-retro-grid/50 disabled:opacity-30 disabled:cursor-not-allowed";

  return (
    <div
      className="h-full flex flex-col items-center justify-center gap-3 p-4 select-none"
      style={{ background: "var(--surface-secondary)" }}
      {...dropHandlers}
    >
      {/* Tape deck visual */}
      <svg width={200} height={80} viewBox="0 0 200 80">
        <rect x={0} y={0} width={200} height={80} rx={6} fill="#222" stroke="#444" strokeWidth={1} />
        {/* Window */}
        <rect x={20} y={10} width={160} height={50} rx={4} fill="#111" stroke="#333" strokeWidth={1} />
        {/* Reels */}
        <Reel cx={65} cy={35} r={18} rotation={leftRotation} />
        <Reel cx={135} cy={35} r={18} rotation={rightRotation} />
        {/* Tape path */}
        <path d="M 47 35 Q 100 60 153 35" fill="none" stroke="#654" strokeWidth={1.5} opacity={fileName ? 0.8 : 0.2} />
        {/* Recording indicator */}
        {mode === "recording" && (
          <circle cx={100} cy={70} r={3} fill="#ff3333">
            <animate attributeName="opacity" values="1;0.3;1" dur="1s" repeatCount="indefinite" />
          </circle>
        )}
      </svg>

      {/* Status + file info */}
      <div className="text-xs text-text-muted font-mono truncate max-w-full">
        {statusText}
      </div>
      {timeText && (
        <div className="text-[10px] text-text-muted font-mono">
          {timeText}
        </div>
      )}
      {/* What the tape's reader could not play as the tape asks: the tape in the deck is the tape without it. */}
      {warnings.length > 0 && (
        <ul aria-label="What was left out of the tape" className="max-w-full space-y-1 text-[10px] leading-snug text-status-warn">
          {warnings.map((warning) => (
            <li key={warning}>{warning}</li>
          ))}
        </ul>
      )}

      {/* Position indicator */}
      {length > 0 && (
        <div className="w-full max-w-[200px] flex items-center gap-2">
          <div className="flex-1 h-1 bg-retro-grid/30 rounded overflow-hidden">
            <div
              className="h-full bg-retro-grid transition-all duration-300"
              style={{ width: `${progress * 100}%` }}
            />
          </div>
          <span className="text-[10px] text-text-muted font-mono whitespace-nowrap">
            {Math.round(progress * 100)}%
          </span>
        </div>
      )}

      {/* Transport controls */}
      <div className="flex gap-2">
        <button className={btnClass} onClick={onLoad} title={`Load a tape file (${CASSETTE_DECK_EXTENSIONS.split(",").join(", ")})`}>
          Load
        </button>
        <button
          className={`${btnClass} ${mode === "recording" ? "!border-status-error/50 !text-status-error" : ""}`}
          onClick={handleRecord}
          disabled={mode === "recording"}
          title="Start recording"
        >
          Rec
        </button>
        <button
          className={btnClass}
          onClick={handleStop}
          disabled={mode === "idle"}
          title="Stop the tape where it is, or end the recording"
        >
          Stop
        </button>
        <button
          className={btnClass}
          onClick={handleRewind}
          disabled={!fileName || mode === "recording"}
          title="Wind the tape back to its start and play it again"
        >
          Rewind
        </button>
        <button className={btnClass} onClick={handleEject} title="Eject tape">
          Eject
        </button>
      </div>

      {/* Download recorded data */}
      {recordedData && recordedData.length > 0 && (
        <button
          className={`${btnClass} !border-status-ok/50 !text-status-ok`}
          onClick={handleDownload}
        >
          Download Recording ({recordedData.length} bytes)
        </button>
      )}

      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept={CASSETTE_DECK_EXTENSIONS}
        className="hidden"
        onChange={handleFileChange}
      />

      {/* Drop zone hint */}
      {!fileName && (
        <div className="text-xs text-text-muted font-mono">
          Drop tape file here
        </div>
      )}
    </div>
  );
}
