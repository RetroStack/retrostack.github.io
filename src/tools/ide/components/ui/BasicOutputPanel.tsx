"use client";

import { useRef, useEffect } from "react";
import { useEditorStore } from "@/tools/ide/store/editor-store";

export default function BasicOutputPanel() {
  const basicLog = useEditorStore((s) => s.basicLog);
  const clearBasicLog = useEditorStore((s) => s.clearBasicLog);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [basicLog]);

  return (
    <div className="h-full flex flex-col bg-retro-navy/50 overflow-hidden">
      <div className="px-3 py-1 text-xs border-b border-retro-grid/50 flex items-center gap-2 shrink-0">
        <span className="text-text-muted">
          {basicLog.length > 0 ? `${basicLog.length} entries` : "No trace"}
        </span>
        <div className="flex-1" />
        {basicLog.length > 0 && (
          <button
            onClick={clearBasicLog}
            className="text-text-muted hover:text-text-secondary text-[10px]"
          >
            Clear
          </button>
        )}
      </div>
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-3 py-1 font-mono">
        {basicLog.length === 0 && (
          <div className="text-xs text-text-muted italic py-0.5">
            BASIC runtime trace will appear here
          </div>
        )}
        {basicLog.map((entry, i) => (
          <div key={i} className="text-xs text-text-secondary py-0.5 whitespace-pre-wrap">
            {entry}
          </div>
        ))}
      </div>
    </div>
  );
}
