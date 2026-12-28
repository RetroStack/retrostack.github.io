/**
 * The Disk Converter's two actions, apart from its page: open an image, and
 * convert the open one. The page's drop zone and buttons call these, and so
 * do its agent tools.
 */

import { conversionReport, convertDisk, detectAndParse, DISK_FORMATS } from "@/tools/ide/lib/disk-converter/convert";
import { useDiskConverterStore } from "@/tools/ide/store/disk-converter-store";
import { errorMessage } from "@/core/lib/errors";

/** Open a file: detect its format and read its geometry, or record why it is not a disk image. */
export function openDiskImage(name: string, data: Uint8Array): void {
  const store = useDiskConverterStore.getState();
  store.loadFile(name, data);

  try {
    const result = detectAndParse(data, name);
    // A file that is not a disk image reports why rather than being parsed
    // into a plausible-looking zero-track disk and offered for conversion.
    if ("error" in result) {
      store.setParseError(result.error);
      return;
    }
    // What each conversion would lose, before any is asked for: the page says it beside the buttons.
    const conversions = Object.fromEntries(
      DISK_FORMATS.filter((format) => format.id !== result.formatId).map((format) => [format.id, conversionReport(result.disk, format.id)]),
    );
    store.setInputFormat(result.formatId, result.formatName, result.info, conversions);
  } catch (e) {
    store.setParseError(errorMessage(e));
  }
}

export interface ConvertedImage {
  bytes: Uint8Array;
  /** The open image's name with the target format's extension. */
  fileName: string;
}

/**
 * The open image in another format, with the name it saves under. Null when
 * no image is open, or when the conversion fails, which records why as the
 * conversion's error. Each try starts with none: a failure used to stand
 * over the page, where a file that could not be read is reported, through
 * every conversion that worked after it.
 */
export function convertOpenImage(targetId: string): ConvertedImage | null {
  const store = useDiskConverterStore.getState();
  const data = store._inputData;
  const sourceFormat = store.inputFormatId;
  if (!data || !sourceFormat) return null;
  store.setConvertError(null);

  try {
    const converted = convertDisk(data, sourceFormat, targetId);
    const target = DISK_FORMATS.find((f) => f.id === targetId);
    const baseName = store.inputFileName?.replace(/\.[^.]+$/, "") ?? "disk";
    return { bytes: converted, fileName: baseName + (target?.extension ?? ".bin") };
  } catch (e) {
    useDiskConverterStore.getState().setConvertError(errorMessage(e));
    return null;
  }
}
