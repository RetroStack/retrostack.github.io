/**
 * File names the GAL Assembler gives what it saves.
 *
 * @module tools/gal/lib/files
 */

/**
 * The JEDEC file's name, after the device it targets. Every download used to
 * be `output.jed`, so a folder of them said nothing about which was which.
 */
export function jedecFileName(galType: string | undefined): string {
  return galType ? `${galType.toLowerCase()}.jed` : "output.jed";
}

/** The source file's name, after the device it targets, as the JEDEC file's is. */
export function pldFileName(galType: string | undefined): string {
  return galType ? `${galType.toLowerCase()}.pld` : "source.pld";
}
