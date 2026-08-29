"use client";

import React, { useCallback, useRef } from "react";
import { useCassetteStore } from "@/tools/ide/store/cassette-store";
import { useActionsStore } from "@/tools/ide/store/actions-store";
import { triggerDownload } from "@/core/lib/download";
import { readFileBytes, reportFileReadError } from "@/tools/ide/lib/read-file";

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

export default function CassetteDeckPanel() {
  const mode = useCassetteStore((s) => s.mode);
  const position = useCassetteStore((s) => s.position);
  const length = useCassetteStore((s) => s.length);
  const fileName = useCassetteStore((s) => s.fileName);
  const recordedData = useCassetteStore((s) => s.recordedData);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const onLoad = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    readFileBytes(file).then((data) => {
      useCassetteStore.getState().setFileName(file.name);
      useActionsStore.getState().onCassetteLoad?.(data, file.name);
    }, reportFileReadError);
    // Reset input so the same file can be loaded again
    e.target.value = "";
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (!file) return;
    readFileBytes(file).then((data) => {
      useCassetteStore.getState().setFileName(file.name);
      useActionsStore.getState().onCassetteLoad?.(data, file.name);
    }, reportFileReadError);
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
  }, []);

  const handleRecord = useCallback(() => {
    useActionsStore.getState().onCassetteRecord?.();
  }, []);

  const handleStop = useCallback(() => {
    useActionsStore.getState().onCassetteStop?.();
    // If recording was active, download the recorded data
    const store = useCassetteStore.getState();
    if (store.mode === "recording") {
      // Data will arrive asynchronously via cassetteData event
      // We handle download in an effect-like check below
    }
  }, []);

  const handleEject = useCallback(() => {
    useActionsStore.getState().onCassetteEject?.();
    useCassetteStore.getState().setFileName(null);
  }, []);

  // Download recorded data when available
  const handleDownload = useCallback(() => {
    if (!recordedData || recordedData.length === 0) return;
    const blob = new Blob([recordedData.buffer as ArrayBuffer], { type: "application/octet-stream" });
    triggerDownload(blob, "recording.cas");
    useCassetteStore.getState().setRecordedData(null);
  }, [recordedData]);

  // Reel rotation proportional to position
  const progress = length > 0 ? position / length : 0;
  const leftRotation = progress * 720;
  const rightRotation = -progress * 720;

  const statusText =
    mode === "recording"
      ? "Recording..."
      : mode === "playing"
        ? `Playing: ${fileName ?? "tape"}`
        : fileName
          ? `Loaded: ${fileName}`
          : "No Tape";

  const btnClass = "px-2 py-1 rounded text-xs font-mono bg-retro-grid/30 border border-retro-grid/50 text-text-secondary hover:bg-retro-grid/50 disabled:opacity-30 disabled:cursor-not-allowed";

  return (
    <div
      className="h-full flex flex-col items-center justify-center gap-3 p-4 select-none"
      style={{ background: "var(--surface-secondary)" }}
      onDrop={handleDrop}
      onDragOver={handleDragOver}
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
      {length > 0 && (
        <div className="text-[10px] text-text-muted font-mono">
          {(length / 1024).toFixed(1)} KB
        </div>
      )}

      {/* Position indicator */}
      {length > 0 && (
        <div className="w-full max-w-[200px] flex items-center gap-2">
          <div className="flex-1 h-1 bg-retro-grid/30 rounded overflow-hidden">
            <div
              className="h-full bg-retro-grid transition-all duration-300"
              style={{ width: `${Math.min(100, progress * 100)}%` }}
            />
          </div>
          <span className="text-[10px] text-text-muted font-mono whitespace-nowrap">
            {Math.round(progress * 100)}%
          </span>
        </div>
      )}

      {/* Transport controls */}
      <div className="flex gap-2">
        <button className={btnClass} onClick={onLoad} title="Load .CAS file">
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
          title="Stop playback/recording"
        >
          Stop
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
        accept=".cas,.bin,.tzx,.tap,.wav,.uef,.csw,.ddp,.svi,.t64"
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
