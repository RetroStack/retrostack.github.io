/**
 * A file the parsers refuse, as a tool says it.
 *
 * @module tools/binary-editor/lib/agent/openFile
 */
import { AgentToolError } from "@/core/agent/lib/registry";
import { describeImportError } from "@/tools/binary-editor/lib/import/formats";
import { bytesForEditor, type OpenedBytes } from "@/tools/binary-editor/lib/import/openFile";

/** The parser's error as the caller's input to put right: the message, and the line it failed on. */
export function refusedFile(error: unknown): AgentToolError {
  const { message, line, content } = describeImportError(error);
  return new AgentToolError("invalid-input", content === undefined ? message : `${message}\n${line !== undefined ? `${line}: ` : ""}${content}`);
}

/** `bytesForEditor` for a tool: an Intel HEX or S-record file that does not add up is refused. */
export function decodedForEditor(bytes: Uint8Array, name: string): OpenedBytes {
  try {
    return bytesForEditor(bytes, name);
  } catch (error) {
    throw refusedFile(error);
  }
}
