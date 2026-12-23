import { checkSchema, formatSchemaErrors, s, validate, type Infer, type JsonSchema } from "@/core/agent/lib/schema";

/** Compile-time equality: assigning `true` fails to typecheck unless A and B are the same type. */
type Equals<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;

const transform = s.object(
  {
    op: s.enumOf(["flip", "rotate", "invert"], { description: "What to do" }),
    indices: s.array(s.integer({ minimum: 0, maximum: 255 }), { minItems: 1, maxItems: 4 }),
    name: s.string({ minLength: 1, maxLength: 8, pattern: "[A-Z]+" }),
    scale: s.number({ minimum: 0.5, maximum: 4 }),
    preview: s.boolean(),
    offset: s.object({ x: s.integer(), y: s.integer() }, { required: ["x"] }),
  },
  { required: ["op", "indices"] },
);

describe("schema builders", () => {
  it("infer the input type: required keys mandatory, the rest optional, enums as unions", () => {
    const same: Equals<
      Infer<typeof transform>,
      {
        op: "flip" | "rotate" | "invert";
        indices: number[];
        name?: string;
        scale?: number;
        preview?: boolean;
        offset?: { x: number; y?: number };
      }
    > = true;
    expect(same).toBe(true);
  });

  it("produce plain JSON Schema, with nothing but data on them", () => {
    expect(JSON.parse(JSON.stringify(transform))).toEqual(transform);
    expect(Object.getOwnPropertySymbols(transform)).toEqual([]);
    expect(transform.properties.op).toEqual({ type: "string", enum: ["flip", "rotate", "invert"], description: "What to do" });
  });

  it("close every object to unknown arguments", () => {
    expect(s.object({})).toEqual({ type: "object", properties: {}, required: [], additionalProperties: false });
    expect(s.object({ a: s.string() }, { description: "Where" })).toEqual({
      type: "object",
      description: "Where",
      properties: { a: { type: "string" } },
      required: [],
      additionalProperties: false,
    });
  });
});

describe("validate", () => {
  const valid = { op: "flip", indices: [0, 255], name: "AB", scale: 1.5, preview: true, offset: { x: 1 } };

  it("accepts a value that fits", () => {
    expect(validate(transform, valid)).toEqual([]);
  });

  it("accepts an optional argument left undefined", () => {
    expect(validate(transform, { ...valid, name: undefined })).toEqual([]);
  });

  it("reports a missing required argument at its path", () => {
    expect(validate(transform, { op: "flip" })).toEqual([{ path: "/indices", message: "is required" }]);
    expect(validate(transform, { op: "flip", indices: undefined })).toEqual([{ path: "/indices", message: "is required" }]);
  });

  it("names the known arguments when it rejects an unknown one", () => {
    expect(validate(s.object({ a: s.string(), b: s.string() }), { c: 1 })).toEqual([
      { path: "/c", message: "is not a known argument (known: a, b)" },
    ]);
    expect(validate(s.object({}), { c: 1 })).toEqual([{ path: "/c", message: "is not a known argument (known: none)" }]);
  });

  it("does not take inherited names for arguments", () => {
    const schema = s.object({ a: s.string() });
    expect(validate(schema, JSON.parse('{"constructor": 1, "__proto__": {"a": "x"}}'))).toEqual([
      { path: "/constructor", message: "is not a known argument (known: a)" },
      { path: "/__proto__", message: "is not a known argument (known: a)" },
    ]);
    const required = s.object({ toString: s.string() }, { required: ["toString"] });
    expect(validate(required, {})).toEqual([{ path: "/toString", message: "is required" }]);
  });

  it("reports every problem in one pass, so one round trip can fix them all", () => {
    const errors = validate(transform, { op: "spin", indices: [0, 1.5, 300, -1, 2], name: "ab", extra: true });
    expect(errors).toEqual([
      { path: "/op", message: 'must be one of "flip", "rotate", "invert"' },
      { path: "/indices", message: "must have at most 4 items" },
      { path: "/indices/1", message: "expected an integer" },
      { path: "/indices/2", message: "must be at most 255" },
      { path: "/indices/3", message: "must be at least 0" },
      { path: "/name", message: "must match [A-Z]+" },
      { path: "/extra", message: "is not a known argument (known: op, indices, name, scale, preview, offset)" },
    ]);
  });

  it("checks types, naming what arrived", () => {
    expect(validate(s.string(), 1)).toEqual([{ path: "", message: "expected a string, got number" }]);
    expect(validate(s.integer(), "1")).toEqual([{ path: "", message: "expected an integer, got string" }]);
    expect(validate(s.number(), null)).toEqual([{ path: "", message: "expected a number, got null" }]);
    expect(validate(s.boolean(), "true")).toEqual([{ path: "", message: "expected a boolean, got string" }]);
    expect(validate(s.array(s.string()), {})).toEqual([{ path: "", message: "expected an array, got object" }]);
    expect(validate(s.object({}), [])).toEqual([{ path: "", message: "expected an object, got array" }]);
    expect(validate(s.object({}), null)).toEqual([{ path: "", message: "expected an object, got null" }]);
  });

  it("rejects numbers JSON cannot carry", () => {
    expect(validate(s.number(), NaN)).toEqual([{ path: "", message: "must be a finite number" }]);
    expect(validate(s.integer(), Infinity)).toEqual([{ path: "", message: "must be a finite number" }]);
  });

  it("allows fractions for number but not for integer", () => {
    expect(validate(s.number({ minimum: 0.5 }), 0.75)).toEqual([]);
    expect(validate(s.number({ minimum: 0.5 }), 0.25)).toEqual([{ path: "", message: "must be at least 0.5" }]);
    expect(validate(s.integer(), 2)).toEqual([]);
  });

  it("checks string length at both ends", () => {
    const name = s.string({ minLength: 2, maxLength: 3 });
    expect(validate(name, "a")).toEqual([{ path: "", message: "must be at least 2 characters" }]);
    expect(validate(name, "abcd")).toEqual([{ path: "", message: "must be at most 3 characters" }]);
    expect(validate({ type: "string", minLength: 1 }, "")).toEqual([{ path: "", message: "must be at least 1 character" }]);
    expect(validate({ type: "string", maxLength: 1 }, "ab")).toEqual([{ path: "", message: "must be at most 1 character" }]);
    expect(validate({ type: "array", items: { type: "boolean" }, maxItems: 1 }, [true, false])).toEqual([
      { path: "", message: "must have at most 1 item" },
    ]);
    expect(validate(name, "abc")).toEqual([]);
  });

  it("matches a pattern against the whole string, as the assistant's grammar generates it", () => {
    const hex = s.string({ pattern: "[0-9A-F]+" });
    expect(validate(hex, "FF")).toEqual([]);
    expect(validate(hex, "xFFx")).toEqual([{ path: "", message: "must match [0-9A-F]+" }]);
    expect(validate(s.string({ pattern: "a|b" }), "ab")).toEqual([{ path: "", message: "must match a|b" }]);
  });

  it("checks array length at both ends", () => {
    const list = s.array(s.boolean(), { minItems: 1, maxItems: 2 });
    // One of a thing is singular: 113 of the site's string fields say "at least 1".
    expect(validate(list, [])).toEqual([{ path: "", message: "must have at least 1 item" }]);
    expect(validate(list, [true, false, true])).toEqual([{ path: "", message: "must have at most 2 items" }]);
  });

  it("reports nested problems with a JSON Pointer to them", () => {
    expect(validate(transform, { ...valid, offset: { y: "2" } })).toEqual([
      { path: "/offset/x", message: "is required" },
      { path: "/offset/y", message: "expected an integer, got string" },
    ]);
  });

  it("fails a schema it does not understand rather than passing everything", () => {
    expect(validate({ type: "null" } as unknown as JsonSchema, null)).toEqual([{ path: "", message: 'unsupported schema type "null"' }]);
  });
});

describe("formatSchemaErrors", () => {
  it("joins errors into one line an agent can act on", () => {
    expect(
      formatSchemaErrors([
        { path: "", message: "expected an object, got array" },
        { path: "/a", message: "is required" },
      ]),
    ).toBe("(input): expected an object, got array; /a: is required");
  });
});

describe("checkSchema", () => {
  it("accepts everything the builders make", () => {
    expect(checkSchema(transform)).toEqual([]);
  });

  it("rejects keywords outside the subset, wherever they are", () => {
    expect(checkSchema({ type: "string", format: "email" })).toEqual([{ path: "", message: 'keyword "format" is outside the subset' }]);
    expect(
      checkSchema({
        type: "object",
        properties: { a: { type: "array", items: { type: "integer", multipleOf: 2 } } },
        required: [],
        additionalProperties: false,
      }),
    ).toEqual([{ path: "/properties/a/items", message: 'keyword "multipleOf" is outside the subset' }]);
  });

  it("rejects types outside the subset", () => {
    expect(checkSchema({ type: "null" })).toEqual([{ path: "", message: 'unsupported type "null"' }]);
    expect(checkSchema({ type: ["string", "null"] })).toEqual([{ path: "", message: 'unsupported type ["string","null"]' }]);
    expect(checkSchema({ type: "constructor" })).toEqual([{ path: "", message: 'unsupported type "constructor"' }]);
    expect(checkSchema("string")).toEqual([{ path: "", message: "a schema must be an object" }]);
  });

  it("requires objects to be closed and their required keys to exist", () => {
    expect(checkSchema({ type: "object", properties: { a: { type: "string" } }, required: ["b"] })).toEqual([
      { path: "", message: "additionalProperties must be false" },
      { path: "", message: 'required "b" is not a property' },
    ]);
  });

  it("rejects contradictions a consumer would reject or silently ignore", () => {
    expect(checkSchema({ type: "integer", minimum: 5, maximum: 1 })).toEqual([{ path: "", message: "minimum is greater than maximum" }]);
    expect(checkSchema({ type: "string", enum: [] })).toEqual([{ path: "", message: "enum must be a non-empty array" }]);
    expect(checkSchema({ type: "string", pattern: "(" })).toEqual([{ path: "", message: "pattern ( does not compile" }]);
  });
});
