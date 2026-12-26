/*
 * What the S-Record parser says of a file it cannot read. It dropped blank
 * lines before it counted, so the line it named was short by every blank line
 * above; it named "line 0" for what is wrong with the file as a whole; and it
 * wrote a checksum of 05 as "5".
 */
import { parseSRecord, SRecordParseError } from "../sRecordParser";

/** One byte at address 0, and the end record. */
const DATA = "S1040000AA51";
const END = "S9030000FC";

function refusal(content: string): SRecordParseError {
  try {
    parseSRecord(content);
  } catch (error) {
    return error as SRecordParseError;
  }
  throw new Error("The file was read.");
}

describe("what parseSRecord says of a file it cannot read", () => {
  it("counts lines as an editor does, blank ones included", () => {
    const error = refusal([DATA, "", "", "S1040000AA00", END].join("\n"));

    expect(error.line).toBe(4);
    expect(error.message).toBe("S-Record parse error at line 4: Checksum mismatch: expected 51, got 00");
  });

  it("numbers a count record's warning the same way", () => {
    // S5 says two data records came before it; one did.
    const result = parseSRecord([DATA, "", "S5030002FA", END].join("\n"));

    expect(result.warnings).toEqual(["Line 3: Record count mismatch: expected 1, got 2"]);
  });

  it("writes a checksum as the two digits the file has", () => {
    expect(refusal(["S1040000F60A", END].join("\n")).message).toBe("S-Record parse error at line 1: Checksum mismatch: expected 05, got 0A");
  });

  it("names no line for what is wrong with the file as a whole", () => {
    expect(refusal("").message).toBe("S-Record parse error: Empty file");
    expect(refusal("\n \n").line).toBeUndefined();
    expect(refusal(END).message).toBe("S-Record parse error: No data records found");
  });

  it("reads a file with blank lines in it as it reads one without", () => {
    expect(Array.from(parseSRecord([DATA, "", END, ""].join("\r\n")).data)).toEqual([0xaa]);
  });
});

describe("an S-Record file that spans more than the editor opens", () => {
  it("is refused with the limit the editor has and the span the file has", () => {
    // One byte at 0 and, in an S3 record, one 32 MB further on.
    const far = "S30602000000AA4D";

    expect(() => parseSRecord([DATA, far, END].join("\n"))).toThrow("S-Record parse error: Data too large: 33,554,433 bytes is over the 16 MB limit");
  });

  it("is refused at the limit whoever reads it gives", () => {
    const far = "S30602000000AA4D";

    expect(() => parseSRecord([DATA, far, END].join("\n"), 0x10000)).toThrow("S-Record parse error: Data too large: 33,554,433 bytes is over the 64 KB limit");
  });
});
