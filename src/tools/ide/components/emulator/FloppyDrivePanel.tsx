"use client";

import React, { useCallback, useRef, useState } from "react";
import { SingleSelectDropdown } from "@/core/components/SingleSelectDropdown";
import { useDiskStore } from "@/tools/ide/store/disk-store";
import { useActionsStore } from "@/tools/ide/store/actions-store";
import { readFileBytes, reportFileReadError } from "@/tools/ide/lib/read-file";
import {
  BLANK_DISK_TRACKS,
  blankDisk,
  diskFormatFromName,
  emptyDrive,
  type BlankDiskFormat,
} from "@/tools/ide/lib/blank-disk";

const DISK_FORMAT_OPTIONS = [
  { value: "jv1", label: "JV1" },
  { value: "jv3", label: "JV3" },
];

const TRACK_COUNT_OPTIONS = BLANK_DISK_TRACKS.map((tracks) => ({ value: tracks, label: String(tracks) }));


/** Single floppy drive slot with status and controls */
function DriveSlot({ driveIndex }: { driveIndex: number }) {
  const drive = useDiskStore((s) => s.drives[driveIndex]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleLoad = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      readFileBytes(file).then((data) => {
        useDiskStore.getState().setFileName(driveIndex, file.name);
        useActionsStore.getState().onDiskLoad?.(driveIndex, data, diskFormatFromName(file.name));
      }, reportFileReadError);
      e.target.value = "";
    },
    [driveIndex]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      const file = e.dataTransfer.files[0];
      if (!file) return;
      readFileBytes(file).then((data) => {
        useDiskStore.getState().setFileName(driveIndex, file.name);
        useActionsStore.getState().onDiskLoad?.(driveIndex, data, diskFormatFromName(file.name));
      }, reportFileReadError);
    },
    [driveIndex]
  );

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
  }, []);

  const handleEject = useCallback(() => {
    useActionsStore.getState().onDiskEject?.(driveIndex);
    useDiskStore.getState().setFileName(driveIndex, null);
  }, [driveIndex]);

  const btnClass =
    "px-2 py-0.5 rounded text-xs font-mono bg-retro-grid/30 border border-retro-grid/50 text-text-secondary hover:bg-retro-grid/50 disabled:opacity-30 disabled:cursor-not-allowed";

  return (
    <div
      className="flex items-center gap-2 px-3 py-2 rounded border border-retro-grid/50"
      style={{ background: "#1e1e2e" }}
      onDrop={handleDrop}
      onDragOver={handleDragOver}
    >
      {/* Drive icon */}
      <svg width={28} height={28} viewBox="0 0 28 28">
        <rect x={2} y={6} width={24} height={16} rx={2} fill="#222" stroke="#555" strokeWidth={1} />
        <circle cx={14} cy={14} r={5} fill="none" stroke={drive.loaded ? "#4a9" : "#444"} strokeWidth={1} />
        <circle cx={14} cy={14} r={1.5} fill={drive.loaded ? "#4a9" : "#444"} />
        {/* Activity LED */}
        <circle cx={22} cy={19} r={1.5} fill={drive.loaded ? "#4a9" : "#333"} />
      </svg>

      {/* Drive label and status */}
      <div className="flex-1 min-w-0">
        <div className="text-xs font-mono text-text-secondary">
          Drive {driveIndex}:
          {drive.loaded && (
            <span className="text-text-muted ml-1">T{drive.track}</span>
          )}
        </div>
        <div className="text-xs text-text-muted font-mono truncate">
          {drive.fileName ?? (drive.loaded ? "Disk loaded" : "Empty")}
        </div>
      </div>

      {/* Controls */}
      <button className={btnClass} onClick={handleLoad} title="Load disk image">
        Load
      </button>
      <button
        className={btnClass}
        onClick={handleEject}
        disabled={!drive.loaded}
        title="Eject disk"
      >
        Eject
      </button>

      <input
        ref={fileInputRef}
        type="file"
        accept=".jv1,.jv3,.dmk,.dsk,.bin"
        className="hidden"
        onChange={handleFileChange}
      />
    </div>
  );
}

function NewDiskDialog({ onClose, onCreated }: { onClose: () => void; onCreated: (data: Uint8Array, name: string, format: string) => void }) {
  const [format, setFormat] = useState("jv1");
  const [tracks, setTracks] = useState(35);

  const handleCreate = () => {
    const { data, name } = blankDisk(format as BlankDiskFormat, tracks);
    onCreated(data, name, format);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="bg-retro-navy/50 border border-retro-grid/50 rounded-lg p-5 text-sm text-text-primary min-w-[240px]">
        <h3 className="font-semibold mb-3">Create Blank Disk</h3>
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <label className="text-xs text-text-muted w-14">Format:</label>
            <SingleSelectDropdown
              value={format}
              onChange={setFormat}
              options={DISK_FORMAT_OPTIONS}
              preserveOrder
              ariaLabel="Disk format"
              className="w-24"
            />
          </div>
          <div className="flex items-center gap-2">
            <label className="text-xs text-text-muted w-14">Tracks:</label>
            <SingleSelectDropdown
              value={tracks}
              onChange={setTracks}
              options={TRACK_COUNT_OPTIONS}
              numericSort
              ariaLabel="Track count"
              className="w-24"
            />
          </div>
        </div>
        <div className="flex justify-end gap-2 mt-4">
          <button onClick={onClose} className="px-3 py-1 text-xs bg-retro-grid/30 border border-retro-grid/50 rounded text-text-secondary hover:bg-retro-grid/50">Cancel</button>
          <button onClick={handleCreate} className="px-3 py-1 text-xs bg-retro-cyan/30 rounded text-white hover:bg-retro-cyan/20">Create</button>
        </div>
      </div>
    </div>
  );
}

export default function FloppyDrivePanel() {
  const [showNewDisk, setShowNewDisk] = useState(false);
  // A new disk goes in an empty drive. With none, there is nowhere to put it.
  const hasEmptyDrive = useDiskStore((s) => emptyDrive(s.drives) !== null);

  return (
    <div className="h-full flex flex-col gap-2 p-3 select-none" style={{ background: "var(--surface-secondary)" }}>
      <div className="flex items-center">
        <div className="text-xs font-mono text-text-muted uppercase tracking-wider flex-1">
          Floppy Drives
        </div>
        <button
          onClick={() => setShowNewDisk(true)}
          disabled={!hasEmptyDrive}
          className="px-2 py-0.5 text-[10px] bg-retro-grid/30 border border-retro-grid/50 text-text-secondary rounded hover:bg-retro-grid/50 disabled:opacity-40 disabled:cursor-not-allowed"
          title={hasEmptyDrive ? "Create blank disk image" : "Every drive holds a disk. Eject one to make room for a new one."}
        >
          New Disk
        </button>
      </div>
      <DriveSlot driveIndex={0} />
      <DriveSlot driveIndex={1} />
      <DriveSlot driveIndex={2} />
      <DriveSlot driveIndex={3} />
      <div className="text-xs text-text-muted font-mono mt-1">
        Drop .jv1/.jv3/.dmk/.dsk files onto a drive
      </div>
      {showNewDisk && (
        <NewDiskDialog
          onClose={() => setShowNewDisk(false)}
          onCreated={(data, name, format) => {
            // Into the first empty drive. One may have been filled while the dialog was open.
            const driveIdx = emptyDrive(useDiskStore.getState().drives);
            if (driveIdx === null) return;
            useDiskStore.getState().setFileName(driveIdx, name);
            useActionsStore.getState().onDiskLoad?.(driveIdx, data, format);
          }}
        />
      )}
    </div>
  );
}
