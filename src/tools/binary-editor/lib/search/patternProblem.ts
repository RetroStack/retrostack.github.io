/**
 * Why a search pattern cannot be searched for
 *
 * @module tools/binary-editor/lib/search/patternProblem
 */

import type { SearchQueryType } from "@/tools/binary-editor/lib/types";
import { parseHexPattern } from "@/tools/binary-editor/lib/search/hexSearch";
import { parseWildcardPattern } from "@/tools/binary-editor/lib/search/wildcard";

/**
 * What is wrong with a pattern, in a sentence for whoever typed it, or null
 * when it can be searched for. Nothing typed yet is not a problem to report.
 *
 * The parsers answer yes or no. This says which of the two ways each can say
 * no: a character the pattern cannot hold, or a byte that is not whole.
 */
export function patternProblem(type: SearchQueryType, pattern: string): string | null {
  if (pattern === "") return null;
  if (pattern.trim() === "") return "Enter something to search for.";

  if (type === "hex" && parseHexPattern(pattern) === null) {
    return /[^0-9a-fx\s,;:-]/i.test(pattern) ? "Hex takes only the digits 0-9 and A-F." : "Hex needs pairs of digits, such as FF 00 AB.";
  }
  if (type === "wildcard" && parseWildcardPattern(pattern) === null) {
    return /[^0-9a-fx?\s,:-]/i.test(pattern) ? "A wildcard pattern takes hex digits and ? only." : "Each byte needs two characters, such as ?? 00 ?F.";
  }
  return null;
}
