"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { triggerDownload } from "@/core/lib/download";
import { captureScreen, NO_SCREEN_TO_CAPTURE, screenCanvas } from "@/tools/ide/lib/screenshot";
import { useToastStore } from "@/tools/ide/store/toast-store";
import { useActionsStore } from "@/tools/ide/store/actions-store";
import { useEmulatorStore } from "@/tools/ide/store/emulator-store";
import { useIsTouchScreen } from "@/core/hooks/useMediaQuery";

/** What a recording can be saved as, in the order to try them: not every browser can make a WebM. */
const RECORDING_TYPES = [
  { mimeType: "video/webm", extension: "webm" },
  { mimeType: "video/mp4", extension: "mp4" },
];
const NO_SCREEN = "No emulator screen to capture.";
const CANNOT_RECORD = "Screen recording is not supported in this browser.";

const sayError = (message: string) => useToastStore.getState().addToast(message, "error");

/**
 * Whether a screen that can be captured is on the page.
 *
 * Watched, not asked once: the display is another component's to draw, and a
 * machine switch puts a different one there. Only what is added to the page
 * and taken from it is watched, which is how a display comes and goes.
 */
function useHasScreen(): boolean {
  const [hasScreen, setHasScreen] = useState(false);
  useEffect(() => {
    const look = () => setHasScreen(screenCanvas() !== null);
    look();
    const observer = new MutationObserver(look);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);
  return hasScreen;
}

/**
 * What the field an on-screen keyboard types into holds when nothing is being
 * typed: one character, so that the keyboard's Backspace has something to
 * take and is seen. A field that is empty gives no sign of it.
 */
const AT_REST = " ";

/**
 * The emulator's keyboard for a touch screen: a field the on-screen keyboard
 * types into, and the button that brings it up.
 *
 * An on-screen keyboard does not say which key was pressed (its key events
 * read "Unidentified"), so what it typed is read from the field: what was
 * added is typed on the machine, and what was taken away is a Backspace. A
 * line's end is typed as Enter, which is why the field takes more than one
 * line. While the keyboard is composing a word the field is left as the
 * keyboard has it, and put back to rest when it is done.
 */
function TouchKeyboard({ typeText }: { typeText: (text: string) => void }) {
  const running = useEmulatorStore((s) => s.runState === "running");
  const [open, setOpen] = useState(false);
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  /** What the field held when it was last read. */
  const heldRef = useRef(AT_REST);
  const composingRef = useRef(false);

  const rest = useCallback(() => {
    if (fieldRef.current) fieldRef.current.value = AT_REST;
    heldRef.current = AT_REST;
  }, []);

  const handleInput = useCallback(
    (e: React.FormEvent<HTMLTextAreaElement>) => {
      const now = e.currentTarget.value;
      const held = heldRef.current;
      let same = 0;
      while (same < held.length && same < now.length && held[same] === now[same]) same++;
      const typed = "\b".repeat(held.length - same) + now.slice(same);
      if (typed) typeText(typed);
      heldRef.current = now;
      if (!composingRef.current && !(e.nativeEvent as InputEvent).isComposing) rest();
    },
    [typeText, rest],
  );

  const handleToggle = useCallback(() => {
    if (open) fieldRef.current?.blur();
    else fieldRef.current?.focus();
  }, [open]);

  return (
    <span className="relative flex items-center">
      <button
        onClick={handleToggle}
        // The button must not take the focus from the field, or pressing it to put the keyboard away brings it straight back.
        onMouseDown={(e) => e.preventDefault()}
        disabled={!running}
        aria-label="Keyboard"
        aria-pressed={open}
        className={`w-5 h-5 flex items-center justify-center rounded disabled:opacity-30 ${
          open ? "text-status-info bg-status-info/15" : "text-text-muted hover:bg-retro-purple/30 hover:text-text-secondary"
        }`}
        title={!running ? "Start the machine to type on it" : open ? "Hide the on-screen keyboard" : "Type on the machine with the on-screen keyboard"}
      >
        <svg width={12} height={12} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.5} aria-hidden="true">
          <rect x={1} y={4} width={14} height={9} rx={1.5} />
          <path d="M4 7h1M7.5 7h1M11 7h1M5 10h6" strokeLinecap="round" />
        </svg>
      </button>
      {/* Out of sight, and of a size that keeps a phone from zooming in on it. */}
      <textarea
        ref={fieldRef}
        aria-label="Type on the machine's keyboard"
        defaultValue={AT_REST}
        rows={1}
        tabIndex={-1}
        inputMode="text"
        enterKeyHint="enter"
        autoCapitalize="off"
        autoCorrect="off"
        autoComplete="off"
        spellCheck={false}
        onInput={handleInput}
        onCompositionStart={() => {
          composingRef.current = true;
        }}
        onCompositionEnd={() => {
          composingRef.current = false;
          rest();
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        className="pointer-events-none absolute left-0 top-0 h-px w-px resize-none overflow-hidden border-0 p-0 opacity-0"
        style={{ fontSize: 16 }}
      />
    </span>
  );
}

export default function EmulatorControls() {
  // A touch screen has no keys to press: where the machine takes typing, a keyboard is offered.
  const isTouchScreen = useIsTouchScreen();
  const typeText = useActionsStore((s) => s.onTypeText);
  // A screenshot and a recording are of a screen drawn as a picture. Most of the machines have none.
  const hasScreen = useHasScreen();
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
    const canvas = screenCanvas();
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
      {isTouchScreen && typeText && <TouchKeyboard typeText={typeText} />}

      {/* Screenshot */}
      <button
        onClick={handleScreenshot}
        disabled={!hasScreen}
        aria-label="Save Screenshot"
        className="w-5 h-5 flex items-center justify-center rounded text-text-muted hover:bg-retro-purple/30 hover:text-text-secondary disabled:opacity-30 disabled:hover:bg-transparent"
        title={hasScreen ? "Save screenshot" : NO_SCREEN_TO_CAPTURE}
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
        // A recording in hand can always be stopped, and is kept, whatever has become of its screen.
        disabled={!hasScreen && !recording}
        aria-label={recording ? "Stop Recording" : "Record Screen"}
        className={`w-5 h-5 flex items-center justify-center rounded disabled:opacity-30 disabled:hover:bg-transparent ${
          recording ? "text-status-error bg-status-error/15" : "text-text-muted hover:bg-retro-purple/30 hover:text-text-secondary"
        }`}
        title={recording ? "Stop recording" : hasScreen ? "Record screen" : NO_SCREEN_TO_CAPTURE}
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
