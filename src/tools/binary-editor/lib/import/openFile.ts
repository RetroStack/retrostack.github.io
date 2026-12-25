/**
 * What Open File puts in the editor.
 *
 * An Intel HEX or S-record file is a ROM written out as text. The pickers
 * offer both among the ROM extensions, and handed them to the editor as they
 * were, so one opened as its own ASCII. They are decoded here, for the
 * library's Open File and drop, the editor's Open File and both agent tools;
 * everything else is opened as it is. C and assembly sources stay text: making
 * bytes of those is the Import page's.
 *
 * @module tools/binary-editor/lib/import/openFile
 */
import { detectFormat, detectFormatFromExtension, isTextContent, loadAddressesOf, parseImport } from "@/tools/binary-editor/lib/import/formats";
import type { RomLoadAddresses } from "@/core/lib/rom/handoff";
import { IntelHexParseError } from "@/tools/binary-editor/lib/import/intelHex";
import { SRecordParseError } from "@/tools/binary-editor/lib/import/sRecord";

/** The two formats that are a ROM written out as text. */
export type RomTextFormat = "intel-hex" | "s-record";

const isRomText = (format: string): format is RomTextFormat => format === "intel-hex" || format === "s-record";

export interface OpenedBytes {
  /** The bytes to edit. */
  bytes: Uint8Array;
  /** The format they were decoded from, when the file was one of the two. */
  decodedFrom?: RomTextFormat;
  /** Where the file said they go, when it was one of the two: the document keeps it for its exports. */
  addresses?: RomLoadAddresses;
}

/**
 * The bytes a file named `fileName` opens as.
 *
 * A file named as one of the two formats, and holding text, is decoded, as
 * the format its content shows when that is the other one. If it does not add
 * up, the parser's error is thrown: opening the text instead is the defect
 * this replaces. A file not named as one is decoded only if it holds one and
 * decodes; otherwise it is opened as it is.
 */
export function bytesForEditor(bytes: Uint8Array, fileName: string): OpenedBytes {
  if (!isTextContent(bytes)) return { bytes };

  const content = new TextDecoder().decode(bytes);
  const held = detectFormat(content);
  const named = detectFormatFromExtension(fileName);
  const decoded = (format: RomTextFormat): OpenedBytes => {
    const result = parseImport(content, format, fileName);
    return { bytes: result.data, decodedFrom: format, addresses: loadAddressesOf(result) };
  };

  if (isRomText(named)) return decoded(isRomText(held) ? held : named);
  if (!isRomText(held)) return { bytes };
  try {
    return decoded(held);
  } catch {
    return { bytes };
  }
}

/** What to say of a file `bytesForEditor` would not decode; null for any other failure. */
export function undecodedFileMessage(error: unknown): string | null {
  if (!(error instanceof IntelHexParseError || error instanceof SRecordParseError)) return null;
  return `${error.message}. To open the file as it is, import it as Binary on the Import page.`;
}
