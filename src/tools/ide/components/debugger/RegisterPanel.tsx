"use client";

import { useState, useCallback } from "react";
import { useEmulatorStore } from "@/tools/ide/store/emulator-store";
import { useEditorStore } from "@/tools/ide/store/editor-store";
import { useActionsStore } from "@/tools/ide/store/actions-store";
import { parseHexInput } from "@/tools/ide/lib/parse-num";
import { getCpu } from "@/tools/ide/lib/cpu/registry";
import { registerAllCpus } from "@/tools/ide/lib/cpu/register-all";
import type { RegisterDisplayGroup } from "@/tools/ide/lib/types/cpu-definition";

registerAllCpus();

function RegisterEntry({ name, value, prevValue, color }: { name: string; value: string; prevValue?: string; color: string }) {
  const changed = prevValue !== undefined && prevValue !== value && prevValue !== "";
  const [editing, setEditing] = useState(false);
  const [editValue, setEditValue] = useState("");

  const handleClick = useCallback(() => {
    setEditValue(value);
    setEditing(true);
  }, [value]);

  const handleSubmit = useCallback(() => {
    setEditing(false);
    const parsed = parseHexInput(editValue, 0xffff);
    if (parsed === null) return;
    const send = useActionsStore.getState().send;
    if (send) {
      send({ type: "writeRegister", register: name.toLowerCase(), value: parsed });
    }
  }, [editValue, name]);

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
      <span
        className={`${changed ? "text-status-warn" : color} cursor-pointer hover:underline`}
        onClick={handleClick}
        title={changed ? `Changed from ${prevValue}` : "Click to edit"}
      >
        {value}
      </span>
      {changed && (
        <span className="text-text-muted text-[9px] ml-0.5" title={`was ${prevValue}`}>
          {"\u2190"}{prevValue}
        </span>
      )}
    </div>
  );
}

function RegisterGroup({ group, prevGroup }: { group: RegisterDisplayGroup; prevGroup?: RegisterDisplayGroup }) {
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
  } catch {
    // CPU not registered yet
  }

  return (
    <div className="p-2">
      {groups.length > 0 ? (
        groups.map((group, i) => (
          <RegisterGroup key={group.label} group={group} prevGroup={prevGroups[i]} />
        ))
      ) : (
        Object.keys(cpuState).length === 0 && (
          <div className="text-xs text-text-muted italic">No CPU loaded</div>
        )
      )}
    </div>
  );
}
