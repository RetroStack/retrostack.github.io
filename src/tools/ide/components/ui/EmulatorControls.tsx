"use client";

import { useCallback, useRef, useState } from "react";
import { triggerDownload } from "@/core/lib/download";

export default function EmulatorControls() {
  const [recording, setRecording] = useState(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const handleToggleRecording = useCallback(() => {
    if (recording) {
      recorderRef.current?.stop();
      setRecording(false);
    } else {
      const canvas = document.querySelector("canvas[data-emulator-display]") as HTMLCanvasElement | null;
      if (!canvas) return;
      try {
        const stream = canvas.captureStream(30);
        const recorder = new MediaRecorder(stream, { mimeType: "video/webm" });
        chunksRef.current = [];
        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) chunksRef.current.push(e.data);
        };
        recorder.onstop = () => {
          triggerDownload(new Blob(chunksRef.current, { type: "video/webm" }), `recording-${Date.now()}.webm`);
          chunksRef.current = [];
        };
        recorder.start();
        recorderRef.current = recorder;
        setRecording(true);
      } catch {
        // MediaRecorder not supported
      }
    }
  }, [recording]);

  const handleScreenshot = useCallback(() => {
    const canvas = document.querySelector("canvas[data-emulator-display]") as HTMLCanvasElement | null;
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (!blob) return;
      triggerDownload(blob, `screenshot-${Date.now()}.png`);
    }, "image/png");
  }, []);

  return (
    <div className="flex items-center gap-0.5" onDoubleClick={(e) => e.stopPropagation()}>
      {/* Screenshot */}
      <button
        onClick={handleScreenshot}
        className="w-5 h-5 flex items-center justify-center rounded text-text-muted hover:bg-retro-purple/30 hover:text-text-secondary"
        title="Save screenshot"
      >
        <svg width={12} height={12} viewBox="0 0 16 16" fill="currentColor">
          <rect x={1} y={3} width={14} height={11} rx={2} fill="none" stroke="currentColor" strokeWidth={1.5} />
          <circle cx={8} cy={9} r={3} fill="none" stroke="currentColor" strokeWidth={1.5} />
          <rect x={5} y={3} width={6} height={2} rx={1} fill="currentColor" opacity={0.5} />
        </svg>
      </button>

      {/* Screen recording */}
      <button
        onClick={handleToggleRecording}
        className={`w-5 h-5 flex items-center justify-center rounded ${
          recording ? "text-status-error bg-status-error/15" : "text-text-muted hover:bg-retro-purple/30 hover:text-text-secondary"
        }`}
        title={recording ? "Stop recording" : "Record screen (WebM)"}
      >
        {recording ? (
          <svg width={10} height={10} viewBox="0 0 10 10">
            <rect x={1} y={1} width={8} height={8} rx={1} fill="currentColor" />
          </svg>
        ) : (
          <svg width={10} height={10} viewBox="0 0 10 10">
            <circle cx={5} cy={5} r={4} fill="currentColor" />
          </svg>
        )}
      </button>
    </div>
  );
}
