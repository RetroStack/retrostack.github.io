/**
 * A text of more than one line.
 *
 * The properties panel edits a text in a box that takes Enter, and the agent
 * may send line breaks too. The canvas drew the whole text as one line of
 * SVG, which shows a line break as a space; its background and border were
 * one line high; and the field that opens on a double-click holds one line,
 * so the breaks were lost at the next key typed there.
 */
import { fireEvent, render } from "@testing-library/react";
import { TextDecorationComponent } from "@/tools/logic/components/decorations/TextDecorationComponent";
import { MAX_TEXT_LINES, TEXT_LINE_HEIGHT, getDecorationBounds, textLines } from "@/tools/logic/lib/decoration-geometry";
import type { DecorationId, TextDecoration } from "@/tools/logic/lib/types";

beforeAll(() => {
  Object.defineProperty(SVGElement.prototype, "getBBox", { configurable: true, value: () => ({ x: 0, y: 0, width: 40, height: 12 }) });
});

const FONT = 10;
const STEP = FONT * TEXT_LINE_HEIGHT;
const text = (value: string, more: Partial<TextDecoration> = {}): TextDecoration => ({
  id: "X0" as DecorationId,
  type: "text",
  style: { strokeColor: "#fff", strokeWidth: 1, opacity: 1 },
  position: { x: 40, y: 50 },
  text: value,
  fontSize: FONT,
  fontFamily: "monospace",
  ...more,
});

function draw(decoration: TextDecoration, isSelected = false) {
  const onTextChange = jest.fn();
  const { container } = render(
    <svg>
      <TextDecorationComponent decoration={decoration} isSelected={isSelected} onTextChange={onTextChange} />
    </svg>,
  );
  return { container, onTextChange, drawn: () => container.querySelector("text")! };
}

describe("the lines of a text", () => {
  it("are what stands between its line breaks, whichever kind", () => {
    expect(textLines("one\ntwo\r\nthree\rfour")).toEqual(["one", "two", "three", "four"]);
    expect(textLines("one")).toEqual(["one"]);
    expect(textLines("")).toEqual([""]);
    expect(textLines("a\n\nb")).toEqual(["a", "", "b"]);
  });

  it("are counted only so far: past the last line drawn, the rest follows on it with spaces for breaks, as all of it did", () => {
    const many = Array.from({ length: MAX_TEXT_LINES + 50 }, (_, i) => `l${i}`).join("\n");

    const lines = textLines(many);

    expect(lines).toHaveLength(MAX_TEXT_LINES);
    expect(lines[0]).toBe("l0");
    expect(lines.at(-1)!.startsWith(`l${MAX_TEXT_LINES - 1} l${MAX_TEXT_LINES} `)).toBe(true);
    expect(lines.at(-1)!.endsWith(`l${MAX_TEXT_LINES + 49}`)).toBe(true);
  });
});

describe("a text of several lines on the canvas", () => {
  it("is drawn a line to each, one below the other from where the text is", () => {
    const { drawn } = draw(text("one\ntwo\nthree"));

    const spans = [...drawn().querySelectorAll("tspan")];

    expect(spans.map((span) => span.textContent)).toEqual(["one", "two", "three"]);
    expect(spans.map((span) => [Number(span.getAttribute("x")), Number(span.getAttribute("y"))])).toEqual([
      [40, 50],
      [40, 50 + STEP],
      [40, 50 + 2 * STEP],
    ]);
  });

  it("keeps the place of a line that is empty", () => {
    const { drawn } = draw(text("a\n\nb"));

    expect([...drawn().querySelectorAll("tspan")].map((span) => Number(span.getAttribute("y")))).toEqual([50, 50 + STEP, 50 + 2 * STEP]);
  });

  it("is drawn as it was when it is one line: the text itself, and no spans", () => {
    const { drawn } = draw(text("Clock"));

    expect(drawn().querySelector("tspan")).toBeNull();
    expect(drawn().textContent).toBe("Clock");
  });

  it("has a background and a border as high as its lines, where they were one line high", () => {
    const boxed = { backgroundColor: "#102030", borderColor: "#405060", borderWidth: 1, padding: 4 };
    const heights = (value: string) => {
      const { container } = draw(text(value, boxed));
      return ["#102030", "#405060"].map((colour) => Number(container.querySelector(`rect[fill="${colour}"], rect[stroke="${colour}"]`)!.getAttribute("height")));
    };

    expect(heights("one")).toEqual([FONT + 4, FONT + 4]);
    expect(heights("one\ntwo\nthree")).toEqual([FONT + 4 + 2 * STEP, FONT + 4 + 2 * STEP]);
  });

  it("is turned about the middle of its lines", () => {
    const centreY = (value: string) => {
      const { container } = draw(text(value, { rotation: 90 }));
      return Number(/rotate\(90[ ,]+[-\d.]+[ ,]+([-\d.]+)\)/.exec(container.querySelector("g")!.getAttribute("transform")!)![1]);
    };

    expect(centreY("one")).toBe(50 - FONT / 2);
    expect(centreY("one\ntwo\nthree")).toBe(50 - FONT / 2 + STEP);
  });

  it("is as wide as its longest line and as high as its lines, for the tools that align and select", () => {
    expect(getDecorationBounds(text("ab\nabcd"))).toEqual({ x: 40, y: 40, width: 4 * FONT * 0.6, height: FONT + STEP });
    expect(getDecorationBounds(text("abcd"))).toEqual({ x: 40, y: 40, width: 4 * FONT * 0.6, height: FONT });
  });
});

describe("a text of several lines, edited in place", () => {
  function editing(value: string) {
    const drawing = draw(text(value), true);
    fireEvent.doubleClick(drawing.drawn());
    const field = drawing.container.querySelector("foreignObject textarea, foreignObject input") as HTMLTextAreaElement | HTMLInputElement;
    return { ...drawing, field };
  }

  it("opens in a field that is named, of one line or of several", () => {
    expect(editing("one\ntwo").field).toHaveAccessibleName("Text");
    expect(editing("one").field).toHaveAccessibleName("Text");
  });

  it("opens with its lines, in a field that holds lines", () => {
    const { field } = editing("one\ntwo");

    expect(field.tagName).toBe("TEXTAREA");
    expect(field.value).toBe("one\ntwo");
  });

  it("keeps its line breaks when something is typed, where the next key lost them all", () => {
    const { field, onTextChange } = editing("one\ntwo");

    fireEvent.change(field, { target: { value: `${field.value}!` } });
    fireEvent.blur(field);

    expect(onTextChange).toHaveBeenCalledWith("X0", "one\ntwo!");
  });

  it("is done at Enter, as a text of one line is, and takes a line break at Shift+Enter", () => {
    const { field, container, onTextChange } = editing("one\ntwo");

    fireEvent.keyDown(field, { key: "Enter", shiftKey: true });
    expect(container.querySelector("foreignObject")).not.toBeNull();

    fireEvent.change(field, { target: { value: "one\ntwo\nthree" } });
    fireEvent.keyDown(field, { key: "Enter" });

    expect(container.querySelector("foreignObject")).toBeNull();
    expect(onTextChange).toHaveBeenCalledWith("X0", "one\ntwo\nthree");
  });

  it("is put back at Escape", () => {
    const { field, container, onTextChange } = editing("one\ntwo");

    fireEvent.change(field, { target: { value: "gone" } });
    fireEvent.keyDown(field, { key: "Escape" });

    expect(onTextChange).not.toHaveBeenCalled();
    expect([...container.querySelectorAll("tspan")].map((span) => span.textContent)).toEqual(["one", "two"]);
  });

  it("has a field as high as its lines", () => {
    const height = (value: string) => Number(editing(value).container.querySelector("foreignObject")!.getAttribute("height"));

    expect(height("one\ntwo\nthree") - height("one")).toBe(2 * STEP);
  });

  it("leaves a text of one line the field it had", () => {
    const { field } = editing("Clock");

    expect(field.tagName).toBe("INPUT");
    expect(field.value).toBe("Clock");
  });
});
