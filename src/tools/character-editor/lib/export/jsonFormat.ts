/**
 * What the Character ROM Editor's JSON exports call themselves.
 *
 * Export All and the export wizard write the library's sets in two shapes:
 * one as they are stored, one as rows of pixels. Both carry this name in a
 * `format` field, so that the importer, and a person opening the file, can
 * tell one from any other JSON. The two shapes are told apart by what a set
 * holds, not by the name.
 *
 * @module tools/character-editor/lib/export/jsonFormat
 */
export const CHARSETS_JSON_FORMAT = "retrostack-charsets";
