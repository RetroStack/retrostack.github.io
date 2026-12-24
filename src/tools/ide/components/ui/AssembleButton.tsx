"use client";

import { useActionsStore } from "@/tools/ide/store/actions-store";
import { useEditorStore } from "@/tools/ide/store/editor-store";
import { LOAD_ADDRESS_LABEL } from "@/tools/ide/lib/load-address";
import { AssembleIcon } from "./icons/AssembleIcon";
import { useIsMac } from "@/core/hooks/useKeyboardShortcuts";
import { shortcutLabel } from "@/tools/ide/lib/shortcuts";

export default function AssembleButton() {
  const onAssemble = useActionsStore((s) => s.onAssemble);
  const assembling = useEditorStore((s) => s.assembling);
  const loadAddress = useEditorStore((s) => s.loadAddress);
  const setLoadAddress = useEditorStore((s) => s.setLoadAddress);
  const editorMode = useEditorStore((s) => s.editorMode);
  const onMac = useIsMac();

  return (
    <div className="flex items-center gap-1">
      <input
        type="text"
        value={loadAddress}
        onChange={(e) => setLoadAddress(e.target.value)}
        onDoubleClick={(e) => e.stopPropagation()}
        className="bg-retro-grid/30 text-text-primary border border-retro-grid/50 rounded px-1.5 py-0 text-xs w-16 font-mono h-5"
        title={LOAD_ADDRESS_LABEL}
        aria-label={LOAD_ADDRESS_LABEL}
      />
      <button
        onClick={onAssemble ?? undefined}
        onDoubleClick={(e) => e.stopPropagation()}
        disabled={assembling}
        className="w-5 h-5 flex items-center justify-center rounded text-status-info hover:bg-retro-purple/30 disabled:opacity-30 disabled:hover:bg-transparent"
        title={`${editorMode === "basic" ? "Compile" : "Assemble"} (${shortcutLabel("assemble", onMac)})`}
      >
        {assembling ? (
          <span className="w-3 h-3 border border-retro-cyan border-t-transparent rounded-full animate-spin" />
        ) : (
          <AssembleIcon />
        )}
      </button>
    </div>
  );
}
