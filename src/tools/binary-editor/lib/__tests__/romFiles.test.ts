/**
 * One list of the files a ROM is picked from.
 */
import { ROM_FILE_ACCEPT, ROM_FILE_EXTENSIONS } from "../romFiles";

// What each picker listed for itself, before there was one list.
const LIBRARY =
  ".bin,.rom,.chr,.fnt,.dat,.hex,.img,.prg,.nes,.sfc,.smc,.gb,.gbc,.gba,.n64,.z64,.v64,.md,.smd,.gen,.gg,.sms,.pce,.a26,.a78,.lnx,.jag,.cdi,.nds,.3ds,.cia,.xci,.nsp,.wad,.dol,.gcm,.iso,.wbfs,.cso,.pbp,.chd,.srec,.s19,.s28,.s37,.ihex";
const EDITOR = ".bin,.rom,.chr,.fnt,.dat,.hex,.img,.prg";
const COMPARE = ".bin,.rom,.chr,.nes,.sms,.gb,.gbc,.gba,.sfc,.smc";

it.each([
  ["the library's", LIBRARY],
  ["the editor's", EDITOR],
  ["the compare view's", COMPARE],
])("takes every file %s picker took", (_whose, listed) => {
  for (const extension of listed.split(",")) expect(ROM_FILE_EXTENSIONS).toContain(extension);
});

it("lists nothing twice, and nothing none of them took", () => {
  const took = new Set([LIBRARY, EDITOR, COMPARE].flatMap((listed) => listed.split(",")));

  expect(new Set(ROM_FILE_EXTENSIONS).size).toBe(ROM_FILE_EXTENSIONS.length);
  expect([...ROM_FILE_EXTENSIONS].sort()).toEqual([...took].sort());
});

it("is a file input's accept", () => {
  expect(ROM_FILE_ACCEPT).toBe(ROM_FILE_EXTENSIONS.join(","));
  expect(ROM_FILE_ACCEPT.split(",").every((extension) => /^\.[a-z0-9]+$/.test(extension))).toBe(true);
});
