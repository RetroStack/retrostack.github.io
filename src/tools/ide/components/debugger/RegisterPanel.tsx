"use client";

import { useState, useCallback } from "react";
import { useEmulatorStore } from "@/tools/ide/store/emulator-store";
import { useEditorStore } from "@/tools/ide/store/editor-store";
import { useActionsStore } from "@/tools/ide/store/actions-store";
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
    const parsed = parseInt(editValue.replace(/^0x/i, "").replace(/h$/i, ""), 16);
    if (isNaN(parsed)) return;
    const send = useActionsStore.getState().send;
    if (send) {
      send({ type: "writeRegister", register: name.toLowerCase(), value: parsed & 0xffff });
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
          className="w-12 bg-[#0a0a1a] border border-blue-500 rounded px-1 text-yellow-300 font-mono text-xs outline-none"
        />
      </div>
    );
  }

  return (
    <div>
      {name}:{" "}
      <span
        className={`${changed ? "text-orange-300" : color} cursor-pointer hover:underline`}
        onClick={handleClick}
        title={changed ? `Changed from ${prevValue}` : "Click to edit"}
      >
        {value}
      </span>
      {changed && (
        <span className="text-gray-600 text-[9px] ml-0.5" title={`was ${prevValue}`}>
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
      <div className="text-[10px] text-gray-500 uppercase mb-0.5">{group.label}</div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 text-xs font-mono">
        {group.entries.map((entry) => {
          const color =
            entry.name === "PC" ? "text-green-300" :
            entry.name === "SP" ? "text-blue-300" :
            entry.width === "byte" && group.label === "Flags" ? "text-gray-400" :
            "text-yellow-300";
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
          <div className="text-xs text-gray-500 italic">No CPU loaded</div>
        )
      )}
    </div>
  );
}
