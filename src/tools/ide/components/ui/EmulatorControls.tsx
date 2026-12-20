"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { triggerDownload } from "@/core/lib/download";
import { captureScreen } from "@/tools/ide/lib/screenshot";
import { useToastStore } from "@/tools/ide/store/toast-store";

/** What a recording can be saved as, in the order to try them: not every browser can make a WebM. */
const RECORDING_TYPES = [
  { mimeType: "video/webm", extension: "webm" },
  { mimeType: "video/mp4", extension: "mp4" },
];
const NO_SCREEN = "No emulator screen to capture.";
const CANNOT_RECORD = "Screen recording is not supported in this browser.";

const sayError = (message: string) => useToastStore.getState().addToast(message, "error");

export default function EmulatorControls() {
  const [recording, setRecording] = useState(false);
  /** The recording in hand: its recorder, and the stream it is fed from. */
  const recordingRef = useRef<{ recorder: MediaRecorder; stream: MediaStream } | null>(null);

  /** End the recording in hand. The recorder's `onstop` saves it; the stream is let go of. */
  const stopRecording = useCallback(() => {
    const active = recordingRef.current;
    if (!active) return;
    recordingRef.current = null;
    if (active.recorder.state !== "inactive") active.recorder.stop();
    for (const track of active.stream.getTracks()) track.stop();
  }, []);

  // The Emulator tab moved or closed takes these controls with it. The recorder
  // was dropped still running, and what it had recorded was lost.
  useEffect(() => stopRecording, [stopRecording]);

  const handleToggleRecording = useCallback(() => {
    if (recording) {
      stopRecording();
      setRecording(false);
      return;
    }
    const canvas = document.querySelector("canvas[data-emulator-display]") as HTMLCanvasElement | null;
    if (!canvas) return sayError(NO_SCREEN);
    // WebM was asked for by name: where a browser cannot make one the
    // recorder's constructor throws, and the button did nothing.
    const type = typeof MediaRecorder === "undefined" ? undefined : RECORDING_TYPES.find((candidate) => MediaRecorder.isTypeSupported(candidate.mimeType));
    if (!type) return sayError(CANNOT_RECORD);
    try {
      const stream = canvas.captureStream(30);
      const recorder = new MediaRecorder(stream, { mimeType: type.mimeType });
      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      recorder.onstop = () => {
        triggerDownload(new Blob(chunks, { type: type.mimeType }), `recording-${Date.now()}.${type.extension}`);
      };
      recorder.start();
      recordingRef.current = { recorder, stream };
      setRecording(true);
    } catch {
      sayError(CANNOT_RECORD);
    }
  }, [recording, stopRecording]);

  const handleScreenshot = useCallback(() => {
    void captureScreen().then((blob) => {
      if (blob) triggerDownload(blob, `screenshot-${Date.now()}.png`);
      else sayError(NO_SCREEN);
    });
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
        title={recording ? "Stop recording" : "Record screen"}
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
