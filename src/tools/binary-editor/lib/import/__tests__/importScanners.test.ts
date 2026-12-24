/**
 * The string and declaration scanners of the assembly and C-array importers.
 *
 * Both importers found their strings, comments and array declarations with
 * regular expressions that try again from every position, or every way of
 * dividing a run, when no match is there. They run on the page's thread,
 * on files of megabytes: an unterminated string of backslashes took time
 * that doubled with each one, and a long identifier or many unclosed
 * comments took the square of their length.
 *
 * The first half pins what the importers returned before the scanners
 * replaced the expressions, quirks included. The second half is the cost.
 */
import { isAssembly, parseAssembly } from "../assembly";
import { isCArray, parseCArray } from "../cArray";

const bytes = (text: string) => [...text].map((c) => c.charCodeAt(0));
const db = (operands: string) => [...parseAssembly(`  DB ${operands}`).data];
/** The operands between two good lines, so that a line that is refused leaves something to return. */
const between = (operands: string) => {
  const result = parseAssembly(`  DB 1\n  DB ${operands}\n  DB 3`);
  return { data: [...result.data], warnings: result.warnings };
};
const array = (source: string) => {
  const result = parseCArray(source);
  return { data: [...result.data], name: result.arrayName };
};

describe("an assembly string, as it has always been read", () => {
  it("is its characters, with the usual escapes", () => {
    expect(db('"AB"')).toEqual(bytes("AB"));
    expect(db("'AB'")).toEqual(bytes("AB"));
    expect(db('"a\\nb\\t\\0\\\\"')).toEqual([97, 10, 98, 9, 0, 92]);
    expect(db('"x", 1, "y"')).toEqual([120, 1, 121]);
    expect(between('""')).toEqual({ data: [1, 3], warnings: [] });
  });

  it("ends at the quote it began with, so the other kind is a character in it", () => {
    // The line was split into tokens by the string's own quote, and the string
    // then closed at the next quote of either kind: "it's" came in as "it", and
    // every byte after it sat one place early, with no warning.
    expect(db('"it\'s"')).toEqual(bytes("it's"));
    expect(db("'say \"hi\"'")).toEqual(bytes('say "hi"'));
    expect(db('"don\'t", 0, "can\'t"')).toEqual([...bytes("don't"), 0, ...bytes("can't")]);
  });

  it("ends at a quote even after a backslash, and drops a backslash that ends it", () => {
    expect(db('"a\\"')).toEqual(bytes("a"));
    expect(db('"ab\\\\"')).toEqual([97, 98, 92]);
    expect(between("'x\\'")).toEqual({ data: [1, 120, 3], warnings: [] });
  });

  it("costs its whole line, with a warning, when nothing closes it", () => {
    // The line number says where; "Assembly parse error:" inside a warning said nothing more.
    const refused = (literal: string) => ({ data: [1, 3], warnings: [`Line 2: Invalid string literal: ${literal}`] });

    expect(between('"never closed')).toEqual(refused('"never closed'));
    expect(between('"\\\\\\\\')).toEqual(refused('"\\\\\\\\'));
    expect(between('2, "never')).toEqual(refused('"never'));
  });
});

describe("a C array, as it has always been found", () => {
  it("is the first declaration with a type, a name, brackets and a braced list", () => {
    expect(array("const uint8_t rom[] = { 1, 2, 3 };")).toEqual({ data: [1, 2, 3], name: "rom" });
    expect(array("static const unsigned char font[4] = {0x10,0x20};")).toEqual({ data: [16, 32], name: "font" });
    expect(array("const unsigned data[] = {7};").name).toBe("data");
    expect(array("uint8_t\n  spaced\t[ 2 ]\n =\n { 9 , 8 } ;")).toEqual({ data: [9, 8], name: "spaced" });
  });

  it("passes over what only looks like one, to the first that is whole", () => {
    expect(array("int sizes[3]; int table[] = {}; uint8_t real[] = {5, 6};")).toEqual({ data: [5, 6], name: "real" });
    expect(array("x = y[0]; char a[] = {1}; char b[] = {2};")).toEqual({ data: [1], name: "a" });
    expect(array("foo bar baz qux[] = {4};").name).toBe("qux");
  });

  it("falls back to the first braced list, then to bare values", () => {
    expect(array("data = { 1, 2 };")).toEqual({ data: [1, 2], name: undefined });
    expect(array("{} {3}")).toEqual({ data: [3], name: undefined });
    expect(array("1, 2, 0x03")).toEqual({ data: [1, 2, 3], name: undefined });
    expect(() => parseCArray("int main(void);")).toThrow(/Could not find array data/);
    expect(() => parseCArray("uint8_t open[] = { 1, 2")).toThrow(/Could not find array data/);
  });

  it("ignores comments, closed ones only", () => {
    expect(array("/* uint8_t fake[] = {9}; */ uint8_t real[] = { 1 /* one */, 2 }; // {3}")).toEqual({ data: [1, 2], name: "real" });
    expect(array("/*/ not closed yet */ uint8_t a[] = {4};")).toEqual({ data: [4], name: "a" });
    // An unclosed comment is no comment: what follows it is still read.
    expect(array("uint8_t a[] = {4}; /* trailing").name).toBe("a");
    expect(array("/* open uint8_t b[] = {6};").name).toBe("b");
  });
});

describe("telling the two formats from other text, as it has always been done", () => {
  it("takes a data directive at the start of a line for assembly, after any blank lines and indent", () => {
    for (const source of ["db 1", "  .byte 1,2", "\n\n\t DEFB 1", "x\n\n  dc.b $01", ".ascii \"a\"", "\r\n.word 1", "  dw 1", "start:", "  loop:  \n db 1", "\n\n\n  label:\t\n", "db\n1"]) {
      expect([source, isAssembly(source)]).toEqual([source, true]);
    }
    for (const source of ["", "\n\n\n", "byte", "x db 1", "the db 1 line", "label: db", "a b:", "1, 2, 3", "db"]) {
      expect([source, isAssembly(source)]).toEqual([source, false]);
    }
  });

  it("takes a typed or qualified array, or a braced hex list, for a C array", () => {
    for (const source of [
      "uint8_t rom[] = {",
      "unsigned  char rom [ ] = {",
      "const int rom[] = {1};",
      "static foo bar[]={",
      "const\n  int rom[] =\n {",
      "x; const a = 1; int rom[] = {",
      "{ 0x1F, 0x20 }",
      "{'\\x1f', 2}",
      "const a; b[\n]\n=\n{",
    ]) {
      expect([source, isCArray(source)]).toEqual([source, true]);
    }
    for (const source of ["", "int rom[] = {1};", "const int rom[4] = {1};", "const x = 5;\nint rom[] = {", "constant rom[] = {", "const\n\nint a;\nint rom[] = {", "const int\nrom[] = {", "{ 1, 2 }", "static x[] = 5;"]) {
      expect([source, isCArray(source)]).toEqual([source, false]);
    }
  });
});

describe("what cannot be matched", () => {
  // Each of these took seconds, minutes or longer than anyone would wait.
  // The limits are generous: on the scanners they take a few milliseconds.
  const within = (milliseconds: number, work: () => void) => {
    const started = performance.now();
    work();
    expect(performance.now() - started).toBeLessThan(milliseconds);
  };

  it("is given up on at once for a string of backslashes that never closes", () => {
    // The expression had two ways to take every backslash and tried them all: twice the time for each one more.
    const unclosed = `"${"\\".repeat(100)}`;

    within(500, () => expect(between(unclosed).warnings).toHaveLength(1));
  });

  it("is passed over at once for an identifier of 200 KB with no array after it", () => {
    const source = `${"G".repeat(200_000)} uint8_t rom[] = {1, 2};`;

    within(500, () => expect(array(source)).toEqual({ data: [1, 2], name: "rom" }));
    within(500, () => expect(() => parseCArray(`${"G".repeat(200_000)} ${"H".repeat(200_000)}`)).toThrow(/Could not find array data/));
  });

  it("is passed over at once for thousands of comments and braces that never close", () => {
    const comments = `${"/* ".repeat(50_000)} uint8_t rom[] = {7};`;
    const braces = "{ ".repeat(50_000);
    const declarations = "char a[] = { ".repeat(20_000);

    within(500, () => expect(array(comments).name).toBe("rom"));
    within(500, () => expect(() => parseCArray(braces)).toThrow(/Could not find array data/));
    within(500, () => expect(() => parseCArray(declarations)).toThrow(/Could not find array data/));
  });

  it("is passed over at once for a file of blank lines, and a line of one keyword repeated", () => {
    // Not hostile at all: a listing with tens of thousands of empty lines froze the page for minutes
    // while the import asked which format it was.
    const blank = "\n".repeat(40_000);
    const keywords = "const ".repeat(20_000);

    within(500, () => expect(isAssembly(blank)).toBe(false));
    within(500, () => expect(isAssembly(`${blank}  db 1`)).toBe(true));
    within(500, () => expect(isCArray(keywords)).toBe(false));
    within(500, () => expect(isCArray(`${"static ".repeat(20_000)}x[] = {`)).toBe(true));
  });

  it("is passed over at once for a keyword on every line of a file with no bracket in it", () => {
    // Each line's search for its `[` must stop at the line's end, not run on to the file's.
    const lines = "const a;\n".repeat(200_000);

    within(1000, () => expect(isCArray(lines)).toBe(false));
    within(1000, () => expect(isCArray(`${lines}static b[] = {`)).toBe(true));
  });
});
