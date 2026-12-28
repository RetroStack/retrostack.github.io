"use client";

import { useEffect, useRef, useState } from "react";

import { OverflowMenu, type OverflowMenuItemOrSeparator } from "@/core/components/OverflowMenu";
import { Tooltip } from "@/core/components/Tooltip";
import { TRACK_NAME_MAX_LENGTH, trackNameFrom } from "@/tools/chiptune/lib/model/trackName";
import { CHORD_LANE_HEIGHT } from "@/tools/chiptune/views/edit/components/ChordLane";
import { RULER_HEIGHT } from "@/tools/chiptune/views/edit/components/ArrangementRuler";
import { VOICES_PER_CHIP, type ChipKind, type Track, type TrackId } from "@/tools/chiptune/lib/types";
import { isAyConfig } from "@/tools/chiptune/lib/types";

export interface TrackRailProps {
  tracks: Track[];
  selectedTrackId: TrackId | null;
  laneHeight: number;
  /** Voices in use per track right now, for the voices indicator. */
  voicesInUse?: Record<TrackId, number>;
  onSelect: (trackId: TrackId) => void;
  onToggleMute: (trackId: TrackId) => void;
  onToggleSolo: (trackId: TrackId) => void;
  onAddTrack: (chip: ChipKind) => void;
  /** A name typed into a track's row, already held to what a name may be. */
  onRename?: (trackId: TrackId, name: string) => void;
  /** Put a track at a place in the rail, counted from 0. */
  onMove?: (trackId: TrackId, toIndex: number) => void;
  /** Delete was chosen: the page asks before anything goes. */
  onDelete?: (trackId: TrackId) => void;
  /** Chip Settings was chosen: the page shows the track's. */
  onChipSettings?: (trackId: TrackId) => void;
  /** Add Clip was chosen: a new clip after the track's last. Left out where the song is not edited. */
  onAddClip?: (trackId: TrackId) => void;
  /** Put a section marker on the ruler, at the bar the playhead is in. Left out where the song is not edited. */
  onAddSection?: () => void;
  /**
   * Rendered in the header row that lines up with the chord lane.
   *
   * A slot rather than chord props: the rail is the column of row labels, and
   * the chord lane's label belongs in it for the same reason a track's name
   * does — but the rail has no business knowing what a chord is.
   */
  chordHeaderSlot?: React.ReactNode;
  disabled?: boolean;
}

/**
 * How far down the first lane starts, on both sides of the split.
 *
 * The chord lane, then the ruler. Named here because the rail has to reserve
 * exactly the same space, and a rail whose rows do not line up with the lanes
 * they name is worse than no rail.
 *
 * No allowance for the borders: both elements set an explicit height and the
 * page is `border-box`, so each border is drawn inside the height it belongs to.
 * Adding one for the chord lane's border pushed the rail a pixel below every
 * lane it names.
 */
export const RAIL_HEADER_HEIGHT = CHORD_LANE_HEIGHT + RULER_HEIGHT;

/** The chip's short name, as it appears on the rail badge. */
function chipLabel(track: Track): string {
  if (!isAyConfig(track.chipConfig)) return track.chipConfig.model;
  return track.chipConfig.variant === "ym2149" ? "YM2149" : "AY-3-8910";
}

/** The clock and model line under the track name. */
function chipDetail(track: Track): string {
  const config = track.chipConfig;
  const megahertz = (config.clockHz / 1_000_000).toFixed(3).replace(/0+$/, "").replace(/\.$/, "");
  if (isAyConfig(config)) return `${megahertz} MHz · ${config.stereoMode.toUpperCase()}`;
  return `${megahertz} MHz · ${config.filterCharacter.replace(/^\d+-/, "")}`;
}

/**
 * The track list beside the arrangement.
 *
 * Mirrors the character editor's "Characters" sidebar: a hairline-separated
 * header with a count, then one selectable row per item, cyan for the selected
 * one.
 */
export function TrackRail({
  tracks,
  selectedTrackId,
  laneHeight,
  voicesInUse,
  onSelect,
  onToggleMute,
  onToggleSolo,
  onAddTrack,
  onRename,
  onMove,
  onDelete,
  onChipSettings,
  onAddClip,
  onAddSection,
  chordHeaderSlot,
  disabled = false,
}: TrackRailProps) {
  const anySoloed = tracks.some((track) => track.soloed);
  /** The track whose name is being typed, and what has been typed. */
  const [renaming, setRenaming] = useState<{ trackId: TrackId; draft: string } | null>(null);
  const nameBox = useRef<HTMLInputElement>(null);
  // Enter and Escape close the box, and a box that closes can be told it lost the focus: the name is taken once.
  const settled = useRef(true);

  useEffect(() => {
    if (!renaming?.trackId) return;
    nameBox.current?.focus();
    nameBox.current?.select();
  }, [renaming?.trackId]);

  const startRenaming = (track: Track) => {
    settled.current = false;
    setRenaming({ trackId: track.id, draft: track.name });
  };

  const finishRenaming = (take: boolean) => {
    if (settled.current || !renaming) return;
    settled.current = true;
    setRenaming(null);
    const track = tracks.find((entry) => entry.id === renaming.trackId);
    const name = trackNameFrom(renaming.draft);
    if (take && track && name && name !== track.name) onRename?.(track.id, name);
  };

  /** What a track's menu offers, from what the page lets the rail do. */
  const menuFor = (track: Track, index: number): OverflowMenuItemOrSeparator[] => [
    // First: a lane takes a new clip from a click on it, and the keyboard has no lane to click.
    ...(onAddClip ? [{ id: "add-clip", label: "Add Clip", onClick: () => onAddClip(track.id) }] : []),
    ...(onRename ? [{ id: "rename", label: "Rename", onClick: () => startRenaming(track) }] : []),
    ...(onChipSettings ? [{ id: "chip", label: "Chip Settings", onClick: () => onChipSettings(track.id) }] : []),
    ...(onMove
      ? [
          { id: "move-up", label: "Move Up", disabled: index === 0, onClick: () => onMove(track.id, index - 1) },
          { id: "move-down", label: "Move Down", disabled: index === tracks.length - 1, onClick: () => onMove(track.id, index + 1) },
        ]
      : []),
    ...(onDelete ? [{ id: "delete", label: "Delete", variant: "danger" as const, onClick: () => onDelete(track.id) }] : []),
  ];

  return (
    <div className="flex flex-col h-full" data-testid="track-rail">
      {/* The header is split so each half lines up with what it names: this row
          with the chord lane, the next with the ruler. Together they come to
          `RAIL_HEADER_HEIGHT`, so the first track row still starts on the same
          pixel as the first lane of the arrangement. */}
      <div
        className="border-b border-retro-grid/30 flex-shrink-0"
        style={{ height: CHORD_LANE_HEIGHT }}
      >
        {chordHeaderSlot}
      </div>

      <div
        className="px-3 border-b border-retro-grid/30 flex items-center justify-between flex-shrink-0"
        style={{ height: RULER_HEIGHT }}
      >
        <span className="text-sm font-medium text-gray-300">
          Tracks <span className="text-xs text-gray-400 font-mono">{tracks.length}</span>
        </span>
        {/* Beside the ruler, which is where the marker goes. */}
        {onAddSection && (
          <button
            type="button"
            onClick={onAddSection}
            aria-label="Add Section"
            title="Add a section marker at the playhead's bar"
            className="px-1.5 py-0.5 rounded text-[10px] font-mono text-gray-400 hover:text-retro-cyan hover:bg-retro-purple/30 transition-colors"
          >
            + Section
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto">
        {tracks.map((track, index) => {
          const isSelected = track.id === selectedTrackId;
          // A soloed track elsewhere silences this one just as surely as its own
          // mute does, and showing only the mute would be a lie.
          const silenced = track.muted || (anySoloed && !track.soloed);

          return (
            <div
              key={track.id}
              style={{ height: laneHeight }}
              onClick={() => onSelect(track.id)}
              className={`px-3 py-2 border-b border-retro-grid/30 cursor-pointer transition-colors flex flex-col justify-center gap-1 ${
                isSelected ? "bg-retro-cyan/10 border-l-2 border-l-retro-cyan" : "hover:bg-retro-purple/30"
              } ${silenced ? "opacity-50" : ""}`}
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="w-2 h-2 rounded-sm flex-shrink-0" style={{ backgroundColor: track.color }} />
                {renaming?.trackId === track.id ? (
                  <input
                    ref={nameBox}
                    type="text"
                    aria-label="Track name"
                    value={renaming.draft}
                    maxLength={TRACK_NAME_MAX_LENGTH}
                    onChange={(event) => setRenaming({ trackId: track.id, draft: event.target.value })}
                    onClick={(event) => event.stopPropagation()}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") finishRenaming(true);
                      else if (event.key === "Escape") finishRenaming(false);
                    }}
                    onBlur={() => finishRenaming(true)}
                    className="min-w-0 flex-1 px-1 py-0.5 text-xs bg-retro-dark border border-retro-cyan/60 rounded text-text-primary outline-none"
                  />
                ) : (
                  // The name is the row's button: the row itself holds Mute, Solo and the menu, and cannot be one.
                  <button
                    type="button"
                    data-testid="track-name"
                    aria-pressed={isSelected}
                    onClick={(event) => {
                      event.stopPropagation();
                      onSelect(track.id);
                    }}
                    className={`min-w-0 text-left text-xs truncate ${isSelected ? "text-retro-cyan" : "text-gray-300"}`}
                  >
                    {track.name}
                  </button>
                )}
                <span className="ml-auto flex items-center gap-0.5 flex-shrink-0">
                  <StateButton
                    label="M"
                    title={track.muted ? "Unmute" : "Mute"}
                    active={track.muted}
                    activeClass="bg-retro-pink/20 text-retro-pink"
                    disabled={disabled}
                    onClick={() => onToggleMute(track.id)}
                  />
                  <StateButton
                    label="S"
                    title={track.soloed ? "Unsolo" : "Solo"}
                    active={track.soloed}
                    activeClass="bg-retro-amber/20 text-retro-amber-text"
                    disabled={disabled}
                    onClick={() => onToggleSolo(track.id)}
                  />
                  {/* A read-only song's tracks are not renamed, moved or deleted, so it has no menu. */}
                  {!disabled && (
                    // The menu's clicks are its own: opening it does not select the row.
                    <span onClick={(event) => event.stopPropagation()}>
                      <OverflowMenu
                        items={menuFor(track, index)}
                        label={`Options for ${track.name}`}
                        trigger={<span aria-hidden="true">⋯</span>}
                        triggerClassName="w-5 h-5 flex items-center justify-center rounded text-xs text-gray-500 hover:text-gray-300 hover:bg-retro-purple/30 transition-colors"
                      />
                    </span>
                  )}
                </span>
              </div>

              <div className="flex items-center gap-1.5 text-[10px] text-gray-400 font-mono min-w-0">
                <Tooltip content={chipDetail(track)} position="right">
                  <span className="px-1 py-0.5 bg-retro-purple/30 text-retro-pink rounded">{chipLabel(track)}</span>
                </Tooltip>
                <VoicesIndicator inUse={voicesInUse?.[track.id] ?? 0} color={track.color} />
              </div>
            </div>
          );
        })}
      </div>

      <div className="p-2 border-t border-retro-grid/30 flex gap-1">
        <AddTrackButton label="+ AY" title="Add an AY-3-8910 track" onClick={() => onAddTrack("ay")} disabled={disabled} />
        <AddTrackButton label="+ SID" title="Add a MOS 6581 track" onClick={() => onAddTrack("sid")} disabled={disabled} />
      </div>
    </div>
  );
}

/**
 * Three pips, lit for each voice currently sounding.
 *
 * Both chips have exactly three, and the limit is the single thing a beginner
 * runs into first — a fourth note in a chord simply will not play. Showing the
 * count all the time makes the rule visible before it bites.
 */
function VoicesIndicator({ inUse, color }: { inUse: number; color: string }) {
  return (
    <Tooltip content={`${inUse} of ${VOICES_PER_CHIP} voices in use`} position="right">
      <span className="flex items-center gap-0.5" aria-label={`${inUse} of ${VOICES_PER_CHIP} voices`}>
        {Array.from({ length: VOICES_PER_CHIP }, (_, index) => (
          <span
            key={index}
            className="w-1.5 h-1.5 rounded-full"
            style={{ backgroundColor: index < inUse ? color : "var(--retro-grid)" }}
          />
        ))}
      </span>
    </Tooltip>
  );
}

function StateButton({
  label,
  title,
  active,
  activeClass,
  disabled,
  onClick,
}: {
  label: string;
  title: string;
  active: boolean;
  activeClass: string;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      aria-pressed={active}
      disabled={disabled}
      onClick={(event) => {
        event.stopPropagation();
        onClick();
      }}
      className={`w-5 h-5 rounded text-[10px] font-mono transition-colors ${
        active ? activeClass : "text-gray-500 hover:text-gray-300 hover:bg-retro-purple/30"
      }`}
    >
      {label}
    </button>
  );
}

function AddTrackButton({
  label,
  title,
  onClick,
  disabled,
}: {
  label: string;
  title: string;
  onClick: () => void;
  disabled: boolean;
}) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      disabled={disabled}
      className="flex-1 px-2 py-1.5 text-[10px] font-mono rounded bg-retro-cyan/10 text-retro-cyan hover:bg-retro-cyan/20 transition-colors disabled:opacity-40 disabled:cursor-not-allowed touch-target"
    >
      {label}
    </button>
  );
}
