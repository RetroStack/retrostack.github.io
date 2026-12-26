/**
 * A source file's text, read from the bytes of a file somebody chose.
 *
 * The IDE's Open File and the Assembly Converter's Open both read one, and
 * so do the agent tools that take a file in their place.
 *
 * @module tools/ide/lib/source-file
 */

/** The most a file is read as a program: far past any, and short of what would stall an editor. */
export const MAX_SOURCE_FILE_BYTES = 1024 * 1024;

/**
 * The text of a source file, or why it is not one. Its lines are an
 * assembler's lines however they end: a DOS or a CP/M file's, and an old
 * Mac's.
 */
export function sourceFileText(name: string, bytes: Uint8Array): { ok: true; text: string } | { ok: false; reason: string } {
  if (bytes.length > MAX_SOURCE_FILE_BYTES) return { ok: false, reason: `"${name}" is too large to open as a program: 1 MB is the most.` };
  // A zero byte is in no text file, and in nearly every binary: a ROM picked by mistake fills the pane with noise.
  if (bytes.includes(0)) return { ok: false, reason: `"${name}" is not a text file, so it is not opened as a program.` };
  return { ok: true, text: new TextDecoder().decode(bytes).replace(/\r\n?/g, "\n") };
}
