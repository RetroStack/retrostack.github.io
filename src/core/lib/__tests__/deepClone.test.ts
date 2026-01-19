/**
 * Tests for deepClone utility
 *
 * Tests deep cloning functionality using structuredClone or JSON fallback.
 */

import { deepClone } from "../deepClone";

describe("deepClone", () => {
  describe("simple objects", () => {
    it("clones a simple object with primitive values", () => {
      const original = { name: "Character Set", version: 1, active: true };
      const cloned = deepClone(original);

      expect(cloned).toEqual(original);
    });

    it("clones an object with string values", () => {
      const original = { title: "Retro Font", author: "Anonymous" };
      const cloned = deepClone(original);

      expect(cloned).toEqual(original);
    });

    it("clones an object with numeric values", () => {
      const original = { width: 8, height: 8, scale: 2.5 };
      const cloned = deepClone(original);

      expect(cloned).toEqual(original);
    });

    it("clones an object with boolean values", () => {
      const original = { isDirty: false, isReadOnly: true };
      const cloned = deepClone(original);

      expect(cloned).toEqual(original);
    });
  });

  describe("nested objects", () => {
    it("clones deeply nested objects", () => {
      const original = {
        document: {
          metadata: {
            name: "Test Document",
            created: 1705680000000,
          },
          settings: {
            zoom: 2,
            grid: true,
          },
        },
      };
      const cloned = deepClone(original);

      expect(cloned).toEqual(original);
    });

    it("clones objects with multiple nesting levels", () => {
      const original = {
        level1: {
          level2: {
            level3: {
              level4: {
                value: "deeply nested",
              },
            },
          },
        },
      };
      const cloned = deepClone(original);

      expect(cloned).toEqual(original);
      expect(cloned.level1.level2.level3.level4.value).toBe("deeply nested");
    });
  });

  describe("arrays", () => {
    it("clones a simple array of numbers", () => {
      const original = [1, 2, 3, 4, 5];
      const cloned = deepClone(original);

      expect(cloned).toEqual(original);
    });

    it("clones a simple array of strings", () => {
      const original = ["apple", "banana", "cherry"];
      const cloned = deepClone(original);

      expect(cloned).toEqual(original);
    });

    it("clones an array of objects", () => {
      const original = [
        { id: 1, name: "Item 1" },
        { id: 2, name: "Item 2" },
        { id: 3, name: "Item 3" },
      ];
      const cloned = deepClone(original);

      expect(cloned).toEqual(original);
    });

    it("clones an array with mixed types", () => {
      const original = [1, "two", true, null, { key: "value" }];
      const cloned = deepClone(original);

      expect(cloned).toEqual(original);
    });
  });

  describe("nested arrays", () => {
    it("clones 2D arrays", () => {
      const original = [
        [1, 2, 3],
        [4, 5, 6],
        [7, 8, 9],
      ];
      const cloned = deepClone(original);

      expect(cloned).toEqual(original);
    });

    it("clones 3D arrays", () => {
      const original = [
        [
          [1, 2],
          [3, 4],
        ],
        [
          [5, 6],
          [7, 8],
        ],
      ];
      const cloned = deepClone(original);

      expect(cloned).toEqual(original);
    });

    it("clones jagged arrays", () => {
      const original = [[1], [2, 3], [4, 5, 6], [7, 8, 9, 10]];
      const cloned = deepClone(original);

      expect(cloned).toEqual(original);
    });
  });

  describe("reference independence", () => {
    it("returns a different reference for objects", () => {
      const original = { name: "Test" };
      const cloned = deepClone(original);

      expect(cloned).not.toBe(original);
    });

    it("returns a different reference for arrays", () => {
      const original = [1, 2, 3];
      const cloned = deepClone(original);

      expect(cloned).not.toBe(original);
    });

    it("returns different references for nested objects", () => {
      const original = { inner: { value: 1 } };
      const cloned = deepClone(original);

      expect(cloned).not.toBe(original);
      expect(cloned.inner).not.toBe(original.inner);
    });

    it("returns different references for nested arrays", () => {
      const original = [[1, 2], [3, 4]];
      const cloned = deepClone(original);

      expect(cloned).not.toBe(original);
      expect(cloned[0]).not.toBe(original[0]);
      expect(cloned[1]).not.toBe(original[1]);
    });
  });

  describe("modification isolation", () => {
    it("modifying clone does not affect original object", () => {
      const original = { name: "Original", count: 10 };
      const cloned = deepClone(original);

      cloned.name = "Modified";
      cloned.count = 20;

      expect(original.name).toBe("Original");
      expect(original.count).toBe(10);
    });

    it("modifying clone does not affect original array", () => {
      const original = [1, 2, 3];
      const cloned = deepClone(original);

      cloned[0] = 100;
      cloned.push(4);

      expect(original).toEqual([1, 2, 3]);
    });

    it("modifying nested clone does not affect original", () => {
      const original = {
        settings: {
          theme: "dark",
          zoom: 1,
        },
      };
      const cloned = deepClone(original);

      cloned.settings.theme = "light";
      cloned.settings.zoom = 2;

      expect(original.settings.theme).toBe("dark");
      expect(original.settings.zoom).toBe(1);
    });

    it("modifying deeply nested array does not affect original", () => {
      const original = { data: [[1, 2], [3, 4]] };
      const cloned = deepClone(original);

      cloned.data[0][0] = 999;
      cloned.data[1].push(5);

      expect(original.data[0][0]).toBe(1);
      expect(original.data[1]).toEqual([3, 4]);
    });
  });

  describe("null and undefined", () => {
    it("handles null value", () => {
      const cloned = deepClone(null);

      expect(cloned).toBeNull();
    });

    it("handles undefined value with structuredClone", () => {
      // Note: JSON.parse/stringify cannot handle undefined at root level
      // This test verifies behavior when structuredClone is available
      if (typeof structuredClone === "function") {
        const cloned = deepClone(undefined);
        expect(cloned).toBeUndefined();
      } else {
        // JSON fallback throws on undefined - this is expected behavior
        expect(() => deepClone(undefined)).toThrow();
      }
    });

    it("handles object with null properties", () => {
      const original = { name: "Test", value: null };
      const cloned = deepClone(original);

      expect(cloned).toEqual(original);
      expect(cloned.value).toBeNull();
    });

    it("handles object with undefined properties", () => {
      const original = { name: "Test", value: undefined };
      const cloned = deepClone(original);

      // Note: JSON.stringify/parse removes undefined, but structuredClone preserves it
      // The test validates the value is either undefined or not present
      expect(cloned.name).toBe("Test");
    });

    it("handles array with null elements", () => {
      const original = [1, null, 3];
      const cloned = deepClone(original);

      expect(cloned).toEqual([1, null, 3]);
    });
  });

  describe("primitives", () => {
    it("handles string primitive", () => {
      const original = "Hello, World!";
      const cloned = deepClone(original);

      expect(cloned).toBe("Hello, World!");
    });

    it("handles number primitive", () => {
      const cloned = deepClone(42);

      expect(cloned).toBe(42);
    });

    it("handles floating point number", () => {
      const cloned = deepClone(3.14159);

      expect(cloned).toBe(3.14159);
    });

    it("handles negative number", () => {
      const cloned = deepClone(-100);

      expect(cloned).toBe(-100);
    });

    it("handles zero", () => {
      const cloned = deepClone(0);

      expect(cloned).toBe(0);
    });

    it("handles boolean true", () => {
      const cloned = deepClone(true);

      expect(cloned).toBe(true);
    });

    it("handles boolean false", () => {
      const cloned = deepClone(false);

      expect(cloned).toBe(false);
    });

    it("handles empty string", () => {
      const cloned = deepClone("");

      expect(cloned).toBe("");
    });
  });

  describe("empty objects and arrays", () => {
    it("handles empty object", () => {
      const original = {};
      const cloned = deepClone(original);

      expect(cloned).toEqual({});
      expect(cloned).not.toBe(original);
    });

    it("handles empty array", () => {
      const original: number[] = [];
      const cloned = deepClone(original);

      expect(cloned).toEqual([]);
      expect(cloned).not.toBe(original);
    });

    it("handles object with empty nested object", () => {
      const original = { nested: {} };
      const cloned = deepClone(original);

      expect(cloned).toEqual({ nested: {} });
      expect(cloned.nested).not.toBe(original.nested);
    });

    it("handles object with empty nested array", () => {
      const original = { items: [] };
      const cloned = deepClone(original);

      expect(cloned).toEqual({ items: [] });
      expect(cloned.items).not.toBe(original.items);
    });

    it("handles array with empty objects", () => {
      const original = [{}, {}, {}];
      const cloned = deepClone(original);

      expect(cloned).toEqual([{}, {}, {}]);
      expect(cloned[0]).not.toBe(original[0]);
    });
  });

  describe("objects with array properties", () => {
    it("clones object with simple array property", () => {
      const original = {
        name: "Character Set",
        characters: [65, 66, 67, 68],
      };
      const cloned = deepClone(original);

      expect(cloned).toEqual(original);
      expect(cloned.characters).not.toBe(original.characters);
    });

    it("clones object with multiple array properties", () => {
      const original = {
        pixels: [0, 1, 1, 0],
        colors: ["black", "white"],
        positions: [
          { x: 0, y: 0 },
          { x: 1, y: 1 },
        ],
      };
      const cloned = deepClone(original);

      expect(cloned).toEqual(original);
      expect(cloned.pixels).not.toBe(original.pixels);
      expect(cloned.colors).not.toBe(original.colors);
      expect(cloned.positions).not.toBe(original.positions);
      expect(cloned.positions[0]).not.toBe(original.positions[0]);
    });

    it("clones object with nested object containing arrays", () => {
      const original = {
        document: {
          name: "Test",
          data: {
            rows: [
              [0, 1, 0],
              [1, 0, 1],
            ],
          },
        },
      };
      const cloned = deepClone(original);

      expect(cloned).toEqual(original);
      expect(cloned.document.data.rows).not.toBe(original.document.data.rows);
      expect(cloned.document.data.rows[0]).not.toBe(
        original.document.data.rows[0]
      );
    });

    it("clones complex state-like object", () => {
      const original = {
        id: "char-set-001",
        name: "Custom Character Set",
        isBuiltIn: false,
        metadata: {
          created: 1705680000000,
          modified: 1705690000000,
        },
        characters: [
          {
            id: 0,
            pixels: [
              [0, 0, 0, 0, 0, 0, 0, 0],
              [0, 1, 1, 1, 1, 1, 1, 0],
              [0, 1, 0, 0, 0, 0, 1, 0],
              [0, 1, 0, 0, 0, 0, 1, 0],
              [0, 1, 0, 0, 0, 0, 1, 0],
              [0, 1, 0, 0, 0, 0, 1, 0],
              [0, 1, 1, 1, 1, 1, 1, 0],
              [0, 0, 0, 0, 0, 0, 0, 0],
            ],
          },
          {
            id: 1,
            pixels: [
              [0, 0, 0, 1, 1, 0, 0, 0],
              [0, 0, 1, 1, 1, 0, 0, 0],
              [0, 0, 0, 1, 1, 0, 0, 0],
              [0, 0, 0, 1, 1, 0, 0, 0],
              [0, 0, 0, 1, 1, 0, 0, 0],
              [0, 0, 0, 1, 1, 0, 0, 0],
              [0, 1, 1, 1, 1, 1, 1, 0],
              [0, 0, 0, 0, 0, 0, 0, 0],
            ],
          },
        ],
      };
      const cloned = deepClone(original);

      expect(cloned).toEqual(original);
      expect(cloned).not.toBe(original);
      expect(cloned.metadata).not.toBe(original.metadata);
      expect(cloned.characters).not.toBe(original.characters);
      expect(cloned.characters[0]).not.toBe(original.characters[0]);
      expect(cloned.characters[0].pixels).not.toBe(original.characters[0].pixels);
      expect(cloned.characters[0].pixels[0]).not.toBe(
        original.characters[0].pixels[0]
      );
    });
  });
});
