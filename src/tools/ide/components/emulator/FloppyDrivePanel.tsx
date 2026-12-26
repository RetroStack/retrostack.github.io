"use client";

import React, { useCallback, useId, useRef, useState } from "react";
import { useFocusTrap } from "@/core/hooks/useFocusTrap";
import { SingleSelectDropdown } from "@/core/components/SingleSelectDropdown";
import { useDiskStore } from "@/tools/ide/store/disk-store";
import { useEmulatorStore } from "@/tools/ide/store/emulator-store";
import { createBlankDisk, downloadDisk, ejectDisk, loadDisk } from "@/tools/ide/lib/media-actions";
import { readFileBytes, reportFileReadError } from "@/tools/ide/lib/read-file";
import {
  BLANK_DISK_FORMATS,
  BLANK_DISK_TRACKS,
  DISK_IMAGE_EXTENSIONS,
  DRIVE_IMAGE_EXTENSIONS,
  emptyDrive,
  type BlankDiskFormat,
} from "@/tools/ide/lib/blank-disk";
import { useFileDrop } from "@/core/hooks/useFileDrop";

const DISK_FORMAT_OPTIONS = BLANK_DISK_FORMATS.map((format) => ({ value: format, label: format.toUpperCase() }));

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
      readFileBytes(file).then((data) => loadDisk(driveIndex, file.name, data), reportFileReadError);
      e.target.value = "";
    },
    [driveIndex]
  );

  const handleDropped = useCallback(
    (files: FileList) => {
      const file = files[0]!;
      readFileBytes(file).then((data) => loadDisk(driveIndex, file.name, data), reportFileReadError);
    },
    [driveIndex]
  );
  const { dropHandlers } = useFileDrop({ onFiles: handleDropped });

  const handleEject = useCallback(() => {
    ejectDisk(driveIndex);
  }, [driveIndex]);

  const btnClass =
    "px-2 py-0.5 rounded text-xs font-mono bg-retro-grid/30 border border-retro-grid/50 text-text-secondary hover:bg-retro-grid/50 disabled:opacity-30 disabled:cursor-not-allowed";

  return (
    <div
      className="flex items-center gap-2 px-3 py-2 rounded border border-retro-grid/50"
      style={{ background: "#1e1e2e" }}
      {...dropHandlers}
    >
      {/* Drive icon */}
      <svg
        width={28}
        height={28}
        viewBox="0 0 28 28"
        role="img"
        aria-label={`Drive ${driveIndex}: ${drive.active ? "in use" : drive.loaded ? "disk loaded" : "empty"}`}
      >
        <rect x={2} y={6} width={24} height={16} rx={2} fill="#222" stroke="#555" strokeWidth={1} />
        <circle cx={14} cy={14} r={5} fill="none" stroke={drive.loaded ? "#4a9" : "#444"} strokeWidth={1} />
        <circle cx={14} cy={14} r={1.5} fill={drive.loaded ? "#4a9" : "#444"} />
        {/* The drive's light: on while the machine has the drive in use. It was on for any drive with a disk in it. */}
        <circle cx={22} cy={19} r={1.5} fill={drive.active ? "#ff3333" : "#333"} />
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
        onClick={() => void downloadDisk(driveIndex)}
        disabled={!drive.loaded}
        title="Download the disk as it is now, with what the program wrote to it"
      >
        Download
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
        accept={DRIVE_IMAGE_EXTENSIONS.join(",")}
        className="hidden"
        onChange={handleFileChange}
      />
    </div>
  );
}

function NewDiskDialog({ onClose }: { onClose: () => void }) {
  const [format, setFormat] = useState("jv1");
  const [tracks, setTracks] = useState(35);

  const handleCreate = () => {
    // Into the first empty drive, or nowhere: one may have been filled while the dialog was open.
    createBlankDisk(format as BlankDiskFormat, tracks);
    onClose();
  };

  const titleId = useId();
  // Tab stays inside, and the focus goes back to New Disk when it closes.
  const panelRef = useFocusTrap<HTMLDivElement>({ isActive: true });
  /** Escape closes it; an open list of formats or tracks has the key first. */
  const closeOnEscape = (event: React.KeyboardEvent) => {
    if (event.key !== "Escape") return;
    if ((event.target as Element).closest('[role="listbox"], [role="menu"], [aria-expanded="true"]')) return;
    event.stopPropagation();
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onKeyDown={closeOnEscape}
        className="bg-retro-navy/50 border border-retro-grid/50 rounded-lg p-5 text-sm text-text-primary min-w-[240px]"
      >
        <h3 id={titleId} className="font-semibold mb-3">Create Blank Disk</h3>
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
  // Known once a machine has loaded; until then the drives are shown, so nothing flashes at start-up.
  const noController = useEmulatorStore((s) => s.loadedMachineId !== null && !s.hasDisk);

  // The panel opens for every machine. On one with no floppy controller a disk went in, was named, and reached nothing.
  if (noController) {
    return (
      <div className="h-full flex items-center justify-center p-6 text-center" style={{ background: "var(--surface-secondary)" }}>
        <p className="text-xs text-text-muted leading-relaxed">
          This machine has no floppy drives.
          <br />
          Disks go into machines that have them, such as the TRS-80 Model I with the expansion interface.
        </p>
      </div>
    );
  }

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
        Drop {DISK_IMAGE_EXTENSIONS.join("/")} files onto a drive
      </div>
      {showNewDisk && (
        <NewDiskDialog onClose={() => setShowNewDisk(false)} />
      )}
    </div>
  );
}
