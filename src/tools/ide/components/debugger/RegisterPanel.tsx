"use client";

import { useState, useCallback } from "react";
import { useEmulatorStore } from "@/tools/ide/store/emulator-store";
import { useEditorStore } from "@/tools/ide/store/editor-store";
import { useActionsStore } from "@/tools/ide/store/actions-store";
import { parseHexInput } from "@/tools/ide/lib/parse-num";
import { getCpu } from "@/tools/ide/lib/cpu/registry";
import { registerAllCpus } from "@/tools/ide/lib/cpu/register-all";
import { createLogger } from "@/core/lib/log";
import type { RegisterDisplayGroup } from "@/tools/ide/lib/types/cpu-definition";

registerAllCpus();

const log = createLogger("ide");

interface RegisterEntryProps {
  name: string;
  value: string;
  prevValue?: string;
  color: string;
  /** The register an edit writes, as the processor names it. */
  register: string;
  /** For a flag: which bit of that register it is, and what the register holds now. */
  flag?: { bit: number; current: number };
}

function RegisterEntry({ name, value, prevValue, color, register, flag }: RegisterEntryProps) {
  const changed = prevValue !== undefined && prevValue !== value && prevValue !== "";
  const [editing, setEditing] = useState(false);
  const [editValue, setEditValue] = useState("");

  const handleClick = useCallback(() => {
    setEditValue(value);
    setEditing(true);
  }, [value]);

  const handleSubmit = useCallback(() => {
    setEditing(false);
    // A flag is 0 or 1, and is written as its bit of the register it is in.
    const parsed = parseHexInput(editValue, flag ? 1 : 0xffff);
    if (parsed === null) return;
    const send = useActionsStore.getState().send;
    if (send) {
      const written = flag ? (flag.current & ~(1 << flag.bit)) | (parsed << flag.bit) : parsed;
      send({ type: "writeRegister", register, value: written });
    }
  }, [editValue, register, flag]);

  if (editing) {
    return (
      <div>
        {name}:{" "}
        <input
          autoFocus
          value={editValue}
          onChange={(e) => setEditValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") handleSubmit();
            if (e.key === "Escape") setEditing(false);
          }}
          onBlur={handleSubmit}
          className="w-12 bg-retro-dark border border-retro-cyan rounded px-1 text-status-warn font-mono text-xs outline-none"
        />
      </div>
    );
  }

  return (
    <div>
      {name}:{" "}
      <button
        type="button"
        className={`${changed ? "text-status-warn" : color} cursor-pointer hover:underline`}
        onClick={handleClick}
        title={changed ? `Changed from ${prevValue}` : "Click to edit"}
        aria-label={`Edit ${name}, ${value}`}
      >
        {value}
      </button>
      {changed && (
        <span className="text-text-muted text-[9px] ml-0.5" title={`was ${prevValue}`}>
          {"\u2190"}{prevValue}
        </span>
      )}
    </div>
  );
}

function RegisterGroup({ group, prevGroup, cpuState }: { group: RegisterDisplayGroup; prevGroup?: RegisterDisplayGroup; cpuState: Record<string, unknown> }) {
  const prevMap = new Map(prevGroup?.entries.map((e) => [e.name, e.value]) ?? []);
  return (
    <div className="mb-1.5">
      <div className="text-[10px] text-text-muted uppercase mb-0.5">{group.label}</div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 text-xs font-mono">
        {group.entries.map((entry) => {
          const color =
            entry.name === "PC" ? "text-status-ok" :
            entry.name === "SP" ? "text-status-info" :
            entry.width === "byte" && group.label === "Flags" ? "text-text-muted" :
            "text-status-warn";
          return (
            <RegisterEntry
              key={entry.name}
              name={entry.name}
              value={entry.value}
              prevValue={prevMap.get(entry.name)}
              color={color}
              // The row's label is not always the register's name: ACCA is `a`,
              // AF' is `af_`, and a flag is a bit of the flags register. The
              // label was sent, and the processor had no register called that.
              register={entry.key ?? entry.name.toLowerCase()}
              flag={entry.bit === undefined || entry.key === undefined ? undefined : { bit: entry.bit, current: Number(cpuState[entry.key] ?? 0) }}
            />
          );
        })}
      </div>
    </div>
  );
}

export default function RegisterPanel() {
  const { cpuState, prevCpuState } = useEmulatorStore();
  const { cpu } = useEditorStore();

  let groups: RegisterDisplayGroup[] = [];
  let prevGroups: RegisterDisplayGroup[] = [];
  try {
    const cpuDef = getCpu(cpu);
    groups = cpuDef.formatRegisters(cpuState);
    if (Object.keys(prevCpuState).length > 0) {
      prevGroups = cpuDef.formatRegisters(prevCpuState);
    }
  } catch (e) {
    // An id the registry does not know, or a formatter that threw: the panel
    // shows no registers, and the console says why. (Every CPU is registered
    // when this module loads, so it is not that one is yet to come.)
    log.errorOnce(`registers:${cpu}`, `the registers of ${cpu} could not be shown`, e);
  }

  return (
    <div className="p-2">
      {groups.length > 0 ? (
        groups.map((group, i) => (
          <RegisterGroup key={group.label} group={group} prevGroup={prevGroups[i]} cpuState={cpuState} />
        ))
      ) : (
        Object.keys(cpuState).length === 0 && (
          <div className="text-xs text-text-muted italic">No CPU loaded</div>
        )
      )}
    </div>
  );
}
