import { s, type Infer } from "@/core/agent/lib/schema";
import {
  annotationsFor,
  checkToolName,
  defineAgentTool,
  firstSentence,
  MAX_TOOL_NAME_LENGTH,
  type AgentToolInput,
  type AgentToolSpec,
} from "@/core/agent/lib/types";

type Equals<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;

const deleteFont = defineAgentTool({
  name: "charrom_delete_font",
  title: "Delete font",
  description: "Delete a font from the library. Undo cannot bring it back.",
  inputSchema: s.object({ id: s.string() }, { required: ["id"] }),
  effect: "destructive",
  confirm: ({ id }) => ({ title: `Delete ${id}?`, message: "It cannot be restored.", confirmLabel: "Delete" }),
});

const listFonts = defineAgentTool({
  name: "charrom_list_fonts",
  title: "List fonts",
  description: "List the fonts in the library.",
  inputSchema: s.object({ query: s.string() }),
  effect: "read",
});

describe("defineAgentTool", () => {
  it("keeps the literal name and the input type for the bindings", () => {
    const name: Equals<typeof deleteFont.name, "charrom_delete_font"> = true;
    const input: Equals<AgentToolInput<typeof deleteFont>, { id: string }> = true;
    const optional: Equals<Infer<typeof listFonts.inputSchema>, { query?: string }> = true;
    expect([name, input, optional]).toEqual([true, true, true]);
  });

  it("builds the confirmation from the call's input", () => {
    expect(deleteFont.effect === "destructive" && deleteFont.confirm({ id: "font-1" })).toEqual({
      title: "Delete font-1?",
      message: "It cannot be restored.",
      confirmLabel: "Delete",
    });
  });

  it("lets every spec sit in one list", () => {
    const specs: readonly AgentToolSpec[] = [deleteFont, listFonts];
    expect(specs.map((spec) => spec.name)).toEqual(["charrom_delete_font", "charrom_list_fonts"]);
  });

  it("refuses, at compile time, a destructive tool without a confirmation and a confirmation on anything else", () => {
    // @ts-expect-error a destructive tool must say what the user is asked
    defineAgentTool({ name: "a_b", title: "", description: "", inputSchema: s.object({}), effect: "destructive" });
    // @ts-expect-error only destructive tools confirm
    defineAgentTool({ name: "a_b", title: "", description: "", inputSchema: s.object({}), effect: "edit", confirm: () => ({ title: "", message: "" }) });
    expect(true).toBe(true);
  });
});

describe("checkToolName", () => {
  it("accepts <prefix>_<verb>_<noun> and <prefix>_<verb>", () => {
    expect(checkToolName("charrom_delete_font", "charrom")).toEqual([]);
    expect(checkToolName("ide_assemble", "ide")).toEqual([]);
    expect(checkToolName("gal_get_jedec2", "gal")).toEqual([]);
  });

  it("rejects names that are not snake_case", () => {
    expect(checkToolName("ide_Assemble", "ide")).toEqual(['"ide_Assemble" is not snake_case <prefix>_<verb>_<noun>']);
    expect(checkToolName("ide-assemble", "ide")).toEqual([
      '"ide-assemble" is not snake_case <prefix>_<verb>_<noun>',
      '"ide-assemble" does not start with "ide_"',
    ]);
    expect(checkToolName("ide__run", "ide")).toEqual(['"ide__run" is not snake_case <prefix>_<verb>_<noun>']);
    expect(checkToolName("ide_run_", "ide")).toEqual(['"ide_run_" is not snake_case <prefix>_<verb>_<noun>']);
  });

  it("rejects a name without its tool's prefix, or with only the prefix", () => {
    expect(checkToolName("gal_assemble", "ide")).toEqual(['"gal_assemble" does not start with "ide_"']);
    expect(checkToolName("ide", "ide")).toEqual(['"ide" is not snake_case <prefix>_<verb>_<noun>', '"ide" does not start with "ide_"']);
  });

  it("rejects a malformed prefix", () => {
    expect(checkToolName("rom_export_run", "rom_export")).toEqual(['prefix "rom_export" must be lowercase letters and digits']);
  });

  it("allows 40 characters and no more", () => {
    const longest = `logic_${"x".repeat(MAX_TOOL_NAME_LENGTH - 6)}`;
    expect(checkToolName(longest, "logic")).toEqual([]);
    expect(checkToolName(`${longest}y`, "logic")).toEqual([`"${longest}y" is 41 characters, over 40`]);
  });
});

describe("firstSentence", () => {
  it("stops at the first sentence end", () => {
    expect(firstSentence("Flip or rotate the selection. Undo restores it.")).toBe("Flip or rotate the selection.");
    expect(firstSentence("Is it running? Returns the state.")).toBe("Is it running?");
  });

  it("does not stop inside a word, a number or a file name", () => {
    expect(firstSentence("Load a .jed file at 1.5x speed. Then run.")).toBe("Load a .jed file at 1.5x speed.");
  });

  it("returns everything when there is no sentence end", () => {
    expect(firstSentence("  List the fonts  ")).toBe("List the fonts");
  });

  /*
   * A "." that stands by itself is a thing being written about, a dark pixel
   * or a held row, and not the end of anything. The sentence was cut at it:
   * the assistant, which is shown first sentences only, chose its tool from
   * "Read characters as rows of # and ."
   */
  it("does not stop at a full stop that stands alone as a token", () => {
    expect(firstSentence("Read characters as rows of # and . for lit and dark pixels. From the selection unless told where.")).toBe(
      "Read characters as rows of # and . for lit and dark pixels.",
    );
    expect(firstSentence("Draw characters by giving their rows of # and . in full. One undo step for the whole call.")).toBe(
      "Draw characters by giving their rows of # and . in full.",
    );
    // With the token last, nothing after it ends the sentence either: it is all one.
    expect(firstSentence("Read the character set a share link carries: its name, size and glyphs as rows of # and .")).toBe(
      "Read the character set a share link carries: its name, size and glyphs as rows of # and .",
    );
    expect(firstSentence("x for a hit and . for none, as the grid does. Then more.")).toBe("x for a hit and . for none, as the grid does.");
    expect(firstSentence("a note starts, . holds, - stops. One voice per text.")).toBe("a note starts, . holds, - stops.");
  });

  it("still ends a sentence at a question or an exclamation", () => {
    expect(firstSentence("Really ? Yes.")).toBe("Really ? Yes.");
    expect(firstSentence("Stop! Now.")).toBe("Stop!");
  });
});

describe("annotationsFor", () => {
  it("marks reads read-only, destructive calls consequential and foreign text untrusted", () => {
    expect(annotationsFor({ effect: "read" })).toEqual({ readOnlyHint: true });
    expect(annotationsFor({ effect: "destructive" })).toEqual({ consequentialHint: true });
    expect(annotationsFor({ effect: "read", untrustedOutput: true })).toEqual({ readOnlyHint: true, untrustedContentHint: true });
  });

  it("claims nothing for calls that change the page but lose nothing", () => {
    for (const effect of ["view", "edit", "navigate", "export"] as const) expect(annotationsFor({ effect })).toEqual({});
  });
});
