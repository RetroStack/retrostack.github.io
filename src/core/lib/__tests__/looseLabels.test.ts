/**
 * The check that finds labels which name no field: what it takes for one, and
 * what it lets pass.
 */
import { looseLabels, looseLabelsIn } from "./looseLabels";

describe("a label that names no field", () => {
  it("is one that is tied to nothing and holds nothing", () => {
    expect(looseLabelsIn(`<div>\n  <label className="text-xs">Width</label>\n  <input type="number" />\n</div>`)).toEqual(["2 Width"]);
  });

  it("is not one that is tied to its field", () => {
    expect(looseLabelsIn(`<label htmlFor={\`\${id}-width\`} className="text-xs">Width</label>`)).toEqual([]);
    expect(looseLabelsIn(`<label\n  htmlFor="invert"\n  className="text-xs"\n>\n  Invert colors\n</label>`)).toEqual([]);
  });

  it("is not one that holds its field", () => {
    expect(looseLabelsIn(`<label className="flex">\n  Width\n  <input type="number" />\n</label>`)).toEqual([]);
    expect(looseLabelsIn(`<label className="flex">\n  <ToggleSwitch checked={on} onChange={(next) => set(next)} />\n  Include Notes\n</label>`)).toEqual([]);
  });

  it("is not one that holds what its caller gives it, which is the field", () => {
    expect(looseLabelsIn(`<label className="flex justify-between">\n  {label}\n  {children}\n</label>`)).toEqual([]);
  });

  it("is one that holds only a help button, which has a name of its own", () => {
    expect(looseLabelsIn(`<label className="flex">\n  Header Format\n  <HelpHint label="About Header Format" content="…" />\n</label>`)).toEqual(["1 Header Format"]);
  });

  it("is one that is tied to its field and acts on a click as well, which presses the field twice", () => {
    expect(looseLabelsIn(`<label\n  htmlFor="invert"\n  onClick={() => set(!on)}\n>\n  Invert colors\n</label>`)).toEqual(["1 Invert colors (pressed twice)"]);
  });

  it("is found whatever its text is made of", () => {
    expect(looseLabelsIn(`<label className="block">{byUnicode ? "Start Code" : "Start Glyph"}</label>`)).toHaveLength(1);
  });

  it("is not looked for in a folder that holds no component", () => {
    expect(() => looseLabels("src/no-such-folder")).toThrow("No components under src/no-such-folder");
  });
});

it("the shared components have no label that names no field", () => {
  expect(looseLabels("src/core")).toEqual([]);
});
