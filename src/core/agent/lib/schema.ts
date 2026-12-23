/**
 * The JSON Schema subset agent tools describe their input with.
 *
 * Every agent tool publishes an input schema twice over: to WebMCP, where a
 * browser agent reads it, and to the on-device assistant, where XGrammar
 * constrains the model's output to it. Both accept far more of JSON Schema
 * than a tool needs, and every extra keyword is one more thing two consumers
 * can disagree about. So tools describe their input with the builders below,
 * which produce plain JSON Schema from a deliberately small subset, and calls
 * are checked against it here before any tool runs.
 *
 * The validator is hand-written because the obvious library is not an
 * option: ajv compiles each schema with `new Function`, which the site's
 * Content Security Policy forbids (no `'unsafe-eval'`).
 *
 * The builders also carry the input's TypeScript type, so a tool's handler
 * receives `{ op: "flip" | "rotate"; index?: number }` rather than
 * `Record<string, unknown>`. The type lives on a phantom symbol property
 * that never exists at runtime, so a schema serialises as plain JSON.
 *
 * @module core/agent/lib/schema
 */

import { formatCount } from "@/core/lib/utils/formatting";

declare const INPUT: unique symbol;

/** Carries the TypeScript type of the value a schema accepts. Never set at runtime. */
interface Phantom<T> {
  readonly [INPUT]?: T;
}

export interface StringSchema {
  type: "string";
  description?: string;
  enum?: readonly string[];
  minLength?: number;
  maxLength?: number;
  /**
   * The whole string must match. JSON Schema leaves patterns unanchored, but
   * the assistant's grammar generates whole strings from them, so the
   * validator anchors too and both agree on what fits.
   */
  pattern?: string;
}

export interface NumberSchema {
  type: "number" | "integer";
  description?: string;
  minimum?: number;
  maximum?: number;
}

export interface BooleanSchema {
  type: "boolean";
  description?: string;
}

export interface ArraySchema {
  type: "array";
  description?: string;
  items: JsonSchema;
  minItems?: number;
  maxItems?: number;
}

export interface ObjectSchema {
  type: "object";
  description?: string;
  properties: Readonly<Record<string, JsonSchema>>;
  required: readonly string[];
  /** Always false: an argument the tool does not know is a mistake worth reporting. */
  additionalProperties: false;
}

export type JsonSchema = StringSchema | NumberSchema | BooleanSchema | ArraySchema | ObjectSchema;

/** The TypeScript type a schema built here accepts. */
export type Infer<S> = S extends Phantom<infer T> ? T : unknown;

type Simplify<T> = { [K in keyof T]: T[K] } & {};

// `-readonly`: the builders' const type parameters infer readonly properties,
// and a binding is free to adjust the input it was handed.
type ObjectInput<P extends Record<string, JsonSchema>, R extends keyof P> = Simplify<
  { -readonly [K in R]: Infer<P[K]> } & { -readonly [K in Exclude<keyof P, R>]?: Infer<P[K]> }
>;

type Options<S> = Omit<S, "type">;

/** Builders for the subset. Each returns plain JSON Schema typed with the value it accepts. */
export const s = {
  string(options: Omit<Options<StringSchema>, "enum"> = {}): StringSchema & Phantom<string> {
    return { type: "string", ...options };
  },

  /** A string restricted to a fixed set, typed as the union of those values. */
  enumOf<const V extends readonly [string, ...string[]]>(
    values: V,
    options: Omit<Options<StringSchema>, "enum"> = {},
  ): StringSchema & Phantom<V[number]> {
    return { type: "string", enum: values, ...options };
  },

  integer(options: Options<NumberSchema> = {}): NumberSchema & Phantom<number> {
    return { type: "integer", ...options };
  },

  number(options: Options<NumberSchema> = {}): NumberSchema & Phantom<number> {
    return { type: "number", ...options };
  },

  boolean(options: Options<BooleanSchema> = {}): BooleanSchema & Phantom<boolean> {
    return { type: "boolean", ...options };
  },

  array<I extends JsonSchema>(items: I, options: Omit<Options<ArraySchema>, "items"> = {}): ArraySchema & Phantom<Infer<I>[]> {
    return { type: "array", items, ...options };
  },

  object<const P extends Record<string, JsonSchema>, const R extends readonly (keyof P & string)[] = []>(
    properties: P,
    options: { required?: R; description?: string } = {},
  ): ObjectSchema & Phantom<ObjectInput<P, R[number]>> {
    return {
      type: "object",
      ...(options.description ? { description: options.description } : {}),
      properties,
      required: options.required ?? [],
      additionalProperties: false,
    };
  },
};

export interface SchemaError {
  /** JSON Pointer to the offending value, e.g. `/indices/2`. Empty for the root. */
  path: string;
  message: string;
}

const hasOwn = (object: object, key: string) => Object.prototype.hasOwnProperty.call(object, key);

function typeName(value: unknown): string {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  return typeof value;
}

/**
 * Check `value` against `schema`. Returns every problem found, not just the
 * first, so a caller can fix an argument list in one round trip.
 */
export function validate(schema: JsonSchema, value: unknown, path = ""): SchemaError[] {
  const errors: SchemaError[] = [];
  const fail = (message: string, at = path) => errors.push({ path: at, message });

  switch (schema.type) {
    case "string": {
      if (typeof value !== "string") {
        fail(`expected a string, got ${typeName(value)}`);
        break;
      }
      if (schema.enum && !schema.enum.includes(value)) {
        fail(`must be one of ${schema.enum.map((v) => JSON.stringify(v)).join(", ")}`);
      }
      if (schema.minLength !== undefined && value.length < schema.minLength) {
        fail(`must be at least ${formatCount(schema.minLength, "character")}`);
      }
      if (schema.maxLength !== undefined && value.length > schema.maxLength) {
        fail(`must be at most ${formatCount(schema.maxLength, "character")}`);
      }
      if (schema.pattern !== undefined && !new RegExp(`^(?:${schema.pattern})$`).test(value)) {
        fail(`must match ${schema.pattern}`);
      }
      break;
    }
    case "number":
    case "integer": {
      if (typeof value !== "number") {
        fail(`expected a${schema.type === "integer" ? "n integer" : " number"}, got ${typeName(value)}`);
        break;
      }
      if (!Number.isFinite(value)) {
        fail("must be a finite number");
        break;
      }
      if (schema.type === "integer" && !Number.isInteger(value)) fail("expected an integer");
      if (schema.minimum !== undefined && value < schema.minimum) fail(`must be at least ${schema.minimum}`);
      if (schema.maximum !== undefined && value > schema.maximum) fail(`must be at most ${schema.maximum}`);
      break;
    }
    case "boolean": {
      if (typeof value !== "boolean") fail(`expected a boolean, got ${typeName(value)}`);
      break;
    }
    case "array": {
      if (!Array.isArray(value)) {
        fail(`expected an array, got ${typeName(value)}`);
        break;
      }
      if (schema.minItems !== undefined && value.length < schema.minItems) {
        fail(`must have at least ${formatCount(schema.minItems, "item")}`);
      }
      if (schema.maxItems !== undefined && value.length > schema.maxItems) {
        fail(`must have at most ${formatCount(schema.maxItems, "item")}`);
      }
      value.forEach((item, index) => errors.push(...validate(schema.items, item, `${path}/${index}`)));
      break;
    }
    case "object": {
      if (typeof value !== "object" || value === null || Array.isArray(value)) {
        fail(`expected an object, got ${typeName(value)}`);
        break;
      }
      const record = value as Record<string, unknown>;
      // Own keys only: `constructor` or `__proto__` must not pass as a known argument.
      for (const key of schema.required) {
        if (!hasOwn(record, key) || record[key] === undefined) fail("is required", `${path}/${key}`);
      }
      for (const [key, item] of Object.entries(record)) {
        if (!hasOwn(schema.properties, key)) {
          fail(`is not a known argument (known: ${Object.keys(schema.properties).join(", ") || "none"})`, `${path}/${key}`);
        } else if (item !== undefined) {
          errors.push(...validate(schema.properties[key], item, `${path}/${key}`));
        }
      }
      break;
    }
    default:
      fail(`unsupported schema type ${JSON.stringify((schema as { type?: unknown }).type)}`);
  }
  return errors;
}

/** One line per error, for a tool result an agent can act on. */
export function formatSchemaErrors(errors: readonly SchemaError[]): string {
  return errors.map((e) => `${e.path || "(input)"}: ${e.message}`).join("; ");
}

const KEYWORDS: Record<JsonSchema["type"], readonly string[]> = {
  string: ["type", "description", "enum", "minLength", "maxLength", "pattern"],
  number: ["type", "description", "minimum", "maximum"],
  integer: ["type", "description", "minimum", "maximum"],
  boolean: ["type", "description"],
  array: ["type", "description", "items", "minItems", "maxItems"],
  object: ["type", "description", "properties", "required", "additionalProperties"],
};

/**
 * Check that a schema stays inside the subset.
 *
 * A schema written by hand rather than with the builders could use a keyword
 * one consumer honours and the other ignores, so the coverage test runs every
 * published schema through this.
 */
export function checkSchema(schema: unknown, path = ""): SchemaError[] {
  const errors: SchemaError[] = [];
  const fail = (message: string) => errors.push({ path, message });
  if (typeof schema !== "object" || schema === null) {
    fail("a schema must be an object");
    return errors;
  }
  const node = schema as Record<string, unknown>;
  if (typeof node.type !== "string" || !hasOwn(KEYWORDS, node.type)) {
    fail(`unsupported type ${JSON.stringify(node.type)}`);
    return errors;
  }
  const allowed = KEYWORDS[node.type as JsonSchema["type"]];
  for (const key of Object.keys(node)) {
    if (!allowed.includes(key)) fail(`keyword "${key}" is outside the subset`);
  }
  if (node.minimum !== undefined && node.maximum !== undefined && (node.minimum as number) > (node.maximum as number)) {
    fail("minimum is greater than maximum");
  }
  if (node.type === "string") {
    if (node.enum !== undefined && (!Array.isArray(node.enum) || node.enum.length === 0)) fail("enum must be a non-empty array");
    if (typeof node.pattern === "string") {
      try {
        new RegExp(node.pattern);
      } catch {
        fail(`pattern ${node.pattern} does not compile`);
      }
    }
  }
  if (node.type === "array") errors.push(...checkSchema(node.items, `${path}/items`));
  if (node.type === "object") {
    if (node.additionalProperties !== false) fail("additionalProperties must be false");
    const properties = (node.properties ?? {}) as Record<string, unknown>;
    for (const key of (node.required ?? []) as string[]) {
      if (!hasOwn(properties, key)) fail(`required "${key}" is not a property`);
    }
    for (const [key, child] of Object.entries(properties)) errors.push(...checkSchema(child, `${path}/properties/${key}`));
  }
  return errors;
}
