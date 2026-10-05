/**
 * Wording for the confirmations agent calls ask: which items a call will
 * remove, by name, so the user sees what they agree to and not just a count.
 *
 * @module core/agent/lib/confirmText
 */

/** The most names a question lists before it counts the rest. */
export const MAX_NAMED = 5;

/** Names quoted and joined: `"A"`, `"A" and "B"`, `"A", "B" and "C"`, then `… and 3 more`. */
export function quotedNames(names: readonly string[]): string {
  const quoted = names.slice(0, MAX_NAMED).map((name) => `"${name}"`);
  const rest = names.length - quoted.length;
  if (rest > 0) return `${quoted.join(", ")} and ${rest} more`;
  if (quoted.length <= 1) return quoted.join("");
  return `${quoted.slice(0, -1).join(", ")} and ${quoted.at(-1)}`;
}

/** `Delete "A"?` for one item, `Delete 3 songs?` for several, with the names in the message: `"A" and "B" are <consequence>`. */
export function deleteQuestion(names: readonly string[], plural: string, consequence: string): { title: string; message: string; confirmLabel: string } {
  return {
    title: names.length === 1 ? `Delete "${names[0]}"?` : `Delete ${names.length} ${plural}?`,
    message: `${quotedNames(names)} ${names.length === 1 ? "is" : "are"} ${consequence}`,
    confirmLabel: "Delete",
  };
}
