/**
 * Keyboard handler factory — creates keyboard handlers based on KeyboardConfig.
 * Replaces the hardcoded if/else chain in page.tsx with config-driven dispatch.
 */

import type { KeyboardConfig } from "@/tools/ide/lib/types/machine-config";
import {
  TRS80_KEY_MAP, TRS80_SHIFT_MAP,
  C64_KEY_MAP,
  asciiToApple1, asciiToSerial, keyToHex,
} from "./keyboard-maps";

export interface WorkerSender {
  send(msg: { type: "keyDown" | "keyUp"; key: string; code: number }): void;
}

export interface KeyboardHandler {
  handleKeyDown(e: KeyboardEvent, worker: WorkerSender): boolean;
  handleKeyUp(e: KeyboardEvent, worker: WorkerSender): boolean;
}

/**
 * Create a keyboard handler from machine keyboard config.
 * Uses keyboard.type to select the right handler, with optional
 * keyMap/shiftMap overrides from config.
 */
export function createKeyboardHandler(config: KeyboardConfig): KeyboardHandler {
  switch (config.type) {
    case "keyboard-matrix":
      return createMatrixHandler(config);
    case "pia":
      return new PIAKeyboardHandler();
    case "serial":
      return new SerialKeyboardHandler();
    case "hex-keypad":
      return new HexKeypadHandler();
    case "front-panel":
      return new FrontPanelHandler();
    default:
      return new NullHandler();
  }
}

/** What a machine's keyboard takes of the host's keys: for the Keyboard Map panel to draw. */
export interface KeyboardDescription {
  type: KeyboardConfig["type"];
  /** Whether a press the browser reports as this `KeyboardEvent.key` is one the machine's keyboard has a key for. */
  takes(key: string): boolean;
}

/**
 * Describe a machine's keyboard by asking the handler its keys go through:
 * one made for the asking, with nobody to send to, so nothing is pressed on
 * any machine. The map then cannot say other than the handler does.
 */
export function describeKeyboard(config: KeyboardConfig): KeyboardDescription {
  const nobody: WorkerSender = { send() {} };
  return {
    type: config.type,
    // A handler for each question: a matrix handler would otherwise be asked with Shift still down from the last one.
    takes: (key) => createKeyboardHandler(config).handleKeyDown({ key, preventDefault() {} } as KeyboardEvent, nobody),
  };
}

// --- Matrix keyboard handler (TRS-80, C64) ---

function createMatrixHandler(config: KeyboardConfig): KeyboardHandler {
  // Use config-provided keyMap/shiftMap if available, else detect from encoding
  const detected = detectMatrixMaps(config);
  const keyMap = config.keyMap ?? detected.keyMap;
  const shiftMap = config.shiftMap ?? detected.shiftMap;

  if (!keyMap) return new NullHandler();

  return {
    handleKeyDown(e: KeyboardEvent, worker: WorkerSender): boolean {
      const key = e.key;
      const mapping = keyMap[key.toLowerCase()] ?? keyMap[key];
      if (mapping) {
        e.preventDefault();
        const bit = "col" in mapping ? (mapping as { row: number; col: number }).col : (mapping as { row: number; bit: number }).bit;
        worker.send({ type: "keyDown", key, code: (mapping.row << 8) | bit });
        return true;
      }
      if (shiftMap) {
        const baseKey = shiftMap[key];
        if (baseKey) {
          const baseMapping = keyMap[baseKey];
          if (baseMapping) {
            e.preventDefault();
            const shiftMapping = keyMap["Shift"];
            if (shiftMapping) {
              const shiftBit = "col" in shiftMapping ? (shiftMapping as { row: number; col: number }).col : (shiftMapping as { row: number; bit: number }).bit;
              worker.send({ type: "keyDown", key: "Shift", code: (shiftMapping.row << 8) | shiftBit });
            }
            const baseBit = "col" in baseMapping ? (baseMapping as { row: number; col: number }).col : (baseMapping as { row: number; bit: number }).bit;
            worker.send({ type: "keyDown", key: baseKey, code: (baseMapping.row << 8) | baseBit });
            return true;
          }
        }
      }
      return false;
    },

    handleKeyUp(e: KeyboardEvent, worker: WorkerSender): boolean {
      const key = e.key;
      const mapping = keyMap[key.toLowerCase()] ?? keyMap[key];
      if (mapping) {
        const bit = "col" in mapping ? (mapping as { row: number; col: number }).col : (mapping as { row: number; bit: number }).bit;
        worker.send({ type: "keyUp", key, code: (mapping.row << 8) | bit });
        return true;
      }
      if (shiftMap) {
        const baseKey = shiftMap[key];
        if (baseKey) {
          const baseMapping = keyMap[baseKey];
          if (baseMapping) {
            const baseBit = "col" in baseMapping ? (baseMapping as { row: number; col: number }).col : (baseMapping as { row: number; bit: number }).bit;
            worker.send({ type: "keyUp", key: baseKey, code: (baseMapping.row << 8) | baseBit });
            const shiftMapping = keyMap["Shift"];
            if (shiftMapping) {
              const shiftBit = "col" in shiftMapping ? (shiftMapping as { row: number; col: number }).col : (shiftMapping as { row: number; bit: number }).bit;
              worker.send({ type: "keyUp", key: "Shift", code: (shiftMapping.row << 8) | shiftBit });
            }
            return true;
          }
        }
      }
      return false;
    },
  };
}

/** Detect which built-in key/shift maps to use based on config properties */
function detectMatrixMaps(config: KeyboardConfig): {
  keyMap: Record<string, { row: number; bit?: number; col?: number }> | null;
  shiftMap: Record<string, string> | undefined;
} {
  if (config.encoding === "row-col") {
    return { keyMap: C64_KEY_MAP as Record<string, { row: number; col: number }>, shiftMap: undefined };
  }
  return { keyMap: TRS80_KEY_MAP as Record<string, { row: number; bit: number }>, shiftMap: TRS80_SHIFT_MAP };
}

// --- PIA keyboard handler (Apple I) ---

class PIAKeyboardHandler implements KeyboardHandler {
  handleKeyDown(e: KeyboardEvent, worker: WorkerSender): boolean {
    const code = asciiToApple1(e.key);
    if (code !== null) {
      e.preventDefault();
      worker.send({ type: "keyDown", key: e.key, code });
      return true;
    }
    return false;
  }

  handleKeyUp(_e: KeyboardEvent, _worker: WorkerSender): boolean {
    return false; // PIA keyboards don't need key-up events
  }
}

// --- Serial terminal keyboard handler (SBC-85, SWTPC) ---

class SerialKeyboardHandler implements KeyboardHandler {
  handleKeyDown(e: KeyboardEvent, worker: WorkerSender): boolean {
    const code = asciiToSerial(e.key);
    if (code !== null) {
      e.preventDefault();
      worker.send({ type: "keyDown", key: e.key, code });
      return true;
    }
    return false;
  }

  handleKeyUp(_e: KeyboardEvent, _worker: WorkerSender): boolean {
    return false; // Serial terminals don't need key-up events
  }
}

// --- Hex keypad handler (MPF-1, SDK-85, KIM-1, ET-3400) ---

class HexKeypadHandler implements KeyboardHandler {
  handleKeyDown(e: KeyboardEvent, worker: WorkerSender): boolean {
    const hex = keyToHex(e.key);
    if (hex !== null) {
      e.preventDefault();
      worker.send({ type: "keyDown", key: e.key, code: hex });
      return true;
    }
    return false;
  }

  handleKeyUp(e: KeyboardEvent, worker: WorkerSender): boolean {
    const hex = keyToHex(e.key);
    if (hex !== null) {
      worker.send({ type: "keyUp", key: e.key, code: hex });
      return true;
    }
    return false;
  }
}

// --- Front panel handler (Altair, IMSAI) ---

class FrontPanelHandler implements KeyboardHandler {
  handleKeyDown(_e: KeyboardEvent, _worker: WorkerSender): boolean {
    return false; // Front panel uses mouse clicks, not keyboard
  }

  handleKeyUp(_e: KeyboardEvent, _worker: WorkerSender): boolean {
    return false;
  }
}

// --- Null handler (fallback) ---

class NullHandler implements KeyboardHandler {
  handleKeyDown(_e: KeyboardEvent, _worker: WorkerSender): boolean {
    return false;
  }

  handleKeyUp(_e: KeyboardEvent, _worker: WorkerSender): boolean {
    return false;
  }
}
