/**
 * The files a ROM is picked from.
 *
 * Three pickers each listed the extensions they took: the library's 46, the
 * editor's 8 and the compare view's 10, so a `.nes` the library opened was
 * greyed out in the editor's own Open File. This is the one list, every
 * extension any of the three took: raw dumps, console and computer images,
 * and the text formats a picked file is read as (Intel HEX, S-record).
 *
 * @module tools/binary-editor/lib/romFiles
 */
export const ROM_FILE_EXTENSIONS = [
  ".bin", ".rom", ".chr", ".fnt", ".dat", ".hex", ".img", ".prg",
  ".nes", ".sfc", ".smc", ".gb", ".gbc", ".gba", ".n64", ".z64", ".v64",
  ".md", ".smd", ".gen", ".gg", ".sms", ".pce", ".a26", ".a78", ".lnx", ".jag",
  ".cdi", ".nds", ".3ds", ".cia", ".xci", ".nsp", ".wad", ".dol", ".gcm", ".iso", ".wbfs", ".cso", ".pbp", ".chd",
  ".srec", ".s19", ".s28", ".s37", ".ihex",
] as const;

/** The list as a file input's `accept`. */
export const ROM_FILE_ACCEPT = ROM_FILE_EXTENSIONS.join(",");
