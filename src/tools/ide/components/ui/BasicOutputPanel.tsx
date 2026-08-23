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
    <div className="h-full flex flex-col bg-[#1a1a2e] overflow-hidden">
      <div className="px-3 py-1 text-xs border-b border-[#2a2a4a] flex items-center gap-2 shrink-0">
        <span className="text-gray-400">
          {basicLog.length > 0 ? `${basicLog.length} entries` : "No trace"}
        </span>
        <div className="flex-1" />
        {basicLog.length > 0 && (
          <button
            onClick={clearBasicLog}
            className="text-gray-500 hover:text-gray-300 text-[10px]"
          >
            Clear
          </button>
        )}
      </div>
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-3 py-1 font-mono">
        {basicLog.length === 0 && (
          <div className="text-xs text-gray-500 italic py-0.5">
            BASIC runtime trace will appear here
          </div>
        )}
        {basicLog.map((entry, i) => (
          <div key={i} className="text-xs text-gray-300 py-0.5 whitespace-pre-wrap">
            {entry}
          </div>
        ))}
      </div>
    </div>
  );
}
