/**
 * NumberField: a number that is typed, then committed.
 *
 * The inputs it replaces clamped and committed on every keystroke. That makes
 * some values impossible to type: on a field with a minimum of 40, the 9 of
 * "90" is clamped to 40 before the 0 arrives, and a "-" on its way to "-5" is
 * read as zero. Each keystroke was also its own undo step.
 */
import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { NumberField } from "../NumberField";

function mount(overrides: Partial<React.ComponentProps<typeof NumberField>> = {}) {
  const onCommit = jest.fn();
  render(<NumberField aria-label="Tempo" value={120} min={40} max={300} onCommit={onCommit} {...overrides} />);
  return { onCommit, field: screen.getByRole("spinbutton", { name: "Tempo" }) as HTMLInputElement };
}

/** Type a value the way a keyboard does: one character at a time, each its own change. */
function type(field: HTMLInputElement, text: string) {
  fireEvent.focus(field);
  for (let i = 1; i <= text.length; i++) fireEvent.change(field, { target: { value: text.slice(0, i) } });
}

describe("NumberField", () => {
  it("lets a value be typed that starts below the minimum, and commits it once on blur", () => {
    const { onCommit, field } = mount();

    type(field, "90");
    // Nothing yet: "9" alone is below the minimum and is not the value meant.
    expect(onCommit).not.toHaveBeenCalled();
    expect(field.value).toBe("90");

    fireEvent.blur(field);

    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit).toHaveBeenCalledWith(90);
  });

  it("lets a negative value be typed", () => {
    const { onCommit, field } = mount({ value: 0, min: -24, max: 24 });

    type(field, "-5");
    fireEvent.blur(field);

    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit).toHaveBeenCalledWith(-5);
  });

  it("commits on Enter without leaving the field", () => {
    const { onCommit, field } = mount();

    type(field, "140");
    fireEvent.keyDown(field, { key: "Enter" });

    expect(onCommit).toHaveBeenCalledWith(140);
    // A blur afterwards has nothing left to commit.
    fireEvent.blur(field);
    expect(onCommit).toHaveBeenCalledTimes(1);
  });

  // Enter goes on to whatever is above the field: a dialog confirms on it. The number has to be there by then.
  it("has committed by the time Enter reaches what is above the field", () => {
    const seen: number[] = [];
    function Above() {
      const [tempo, setTempo] = useState(120);
      return (
        // The handler of the render Enter was pressed in, as a dialog's is: it reads what the page holds now.
        <div onKeyDown={(event) => event.key === "Enter" && seen.push(Number(document.querySelector("output")!.textContent))}>
          <NumberField aria-label="Tempo" value={tempo} min={40} max={300} onCommit={setTempo} />
          <output>{tempo}</output>
        </div>
      );
    }
    render(<Above />);
    const field = screen.getByRole("spinbutton", { name: "Tempo" }) as HTMLInputElement;

    type(field, "140");
    fireEvent.keyDown(field, { key: "Enter" });

    expect(seen).toEqual([140]);
  });

  // A page that says in words of its own that a number is out of range is told when it is, and when it no longer is.
  it("tells a page when what is typed goes out of range, comes back, and when the edit ends", () => {
    const onOutOfRange = jest.fn();
    const { field } = mount({ onOutOfRange });

    type(field, "500");
    expect(onOutOfRange).toHaveBeenLastCalledWith(true);
    fireEvent.change(field, { target: { value: "50" } });
    expect(onOutOfRange).toHaveBeenLastCalledWith(false);
    fireEvent.change(field, { target: { value: "5" } });
    expect(onOutOfRange).toHaveBeenLastCalledWith(true);

    // Left out of range, it takes the nearest it can: there is nothing to say any more.
    fireEvent.blur(field);
    expect(onOutOfRange).toHaveBeenLastCalledWith(false);
  });

  it("says nothing is out of range once Escape puts the old value back", () => {
    const onOutOfRange = jest.fn();
    const { field } = mount({ onOutOfRange });

    type(field, "500");
    fireEvent.keyDown(field, { key: "Escape" });

    expect(onOutOfRange).toHaveBeenLastCalledWith(false);
  });

  it("puts the old value back on Escape and commits nothing", () => {
    const { onCommit, field } = mount();

    type(field, "77");
    fireEvent.keyDown(field, { key: "Escape" });

    expect(field.value).toBe("120");
    fireEvent.blur(field);
    expect(onCommit).not.toHaveBeenCalled();
  });

  it("keeps Escape to itself while there is something to discard, and lets it through otherwise", () => {
    const onOuterKey = jest.fn();
    render(
      <div onKeyDown={onOuterKey}>
        <NumberField aria-label="Passes" value={2} min={1} max={999} onCommit={jest.fn()} />
      </div>,
    );
    const field = screen.getByRole("spinbutton", { name: "Passes" }) as HTMLInputElement;

    // Nothing typed: Escape is the page's, to close a dialog or stop playback.
    fireEvent.keyDown(field, { key: "Escape" });
    expect(onOuterKey).toHaveBeenCalledTimes(1);

    type(field, "9");
    fireEvent.keyDown(field, { key: "Escape" });
    expect(onOuterKey).toHaveBeenCalledTimes(1);
  });

  it("commits what is typed before a Save chord goes on to the page", () => {
    // Ctrl+S and Cmd+S reach the editor's shortcuts from inside a field, and
    // the field has not been left: what it shows must be what is saved.
    const order: string[] = [];
    const onCommit = jest.fn(() => order.push("commit"));
    render(
      <div onKeyDown={() => order.push("page")}>
        <NumberField aria-label="Tempo" value={120} min={40} max={300} onCommit={onCommit} />
      </div>,
    );
    const field = screen.getByRole("spinbutton", { name: "Tempo" }) as HTMLInputElement;

    type(field, "150");
    fireEvent.keyDown(field, { key: "s", metaKey: true });

    expect(onCommit).toHaveBeenCalledWith(150);
    expect(order).toEqual(["commit", "page"]);
  });

  it("does not commit on the chords that edit the text", () => {
    // Select all, to type over a first digit, is not the end of the edit.
    const { onCommit, field } = mount();

    type(field, "9");
    fireEvent.keyDown(field, { key: "a", ctrlKey: true });

    expect(onCommit).not.toHaveBeenCalled();
    expect(field.value).toBe("9");
  });

  it("clamps what is committed to the range, and says so while the draft is outside it", () => {
    const { onCommit, field } = mount();

    type(field, "9999");
    expect(field).toHaveAttribute("aria-invalid", "true");
    expect(field).toHaveAccessibleDescription("Out of range: 40 to 300");

    fireEvent.blur(field);

    expect(onCommit).toHaveBeenCalledWith(300);
    expect(field).not.toHaveAttribute("aria-invalid");
    expect(field).toHaveAccessibleDescription("40 to 300");
  });

  it("names its range for anyone who asks, without an error", () => {
    const { field } = mount();

    expect(field).toHaveAttribute("min", "40");
    expect(field).toHaveAttribute("max", "300");
    expect(field).toHaveAccessibleDescription("40 to 300");
    expect(field).not.toHaveAttribute("aria-invalid");
  });

  // A field that had a hint in its title has it still: the range stands after it, and gives way to the error.
  it("says what it is for before its range, where it is told", () => {
    const { field } = mount({ hint: "Beats per minute" });
    expect(field).toHaveAttribute("title", "Beats per minute: 40 to 300");

    type(field, "500");
    expect(field).toHaveAttribute("title", "Out of range: 40 to 300");
  });

  it("says what it is for alone, where it has no limits", () => {
    const { field } = mount({ hint: "Where the lines start", min: undefined, max: undefined });

    expect(field).toHaveAttribute("title", "Where the lines start");
  });

  it("takes any number where it has no limits, and describes none", () => {
    // A coordinate: no least, no most.
    const onCommit = jest.fn();
    render(<NumberField aria-label="X" value={10} integer={false} onCommit={onCommit} />);
    const field = screen.getByRole("spinbutton", { name: "X" }) as HTMLInputElement;

    type(field, "-12345.5");
    expect(field).not.toHaveAttribute("aria-invalid");
    fireEvent.blur(field);

    expect(onCommit).toHaveBeenCalledWith(-12345.5);
    expect(field).not.toHaveAttribute("title");
    expect(field).not.toHaveAttribute("min");
    expect(field).not.toHaveAttribute("max");
  });

  it("holds to the one limit it has, and names it", () => {
    const onCommit = jest.fn();
    render(<NumberField aria-label="Width" value={100} min={10} onCommit={onCommit} />);
    const field = screen.getByRole("spinbutton", { name: "Width" }) as HTMLInputElement;
    expect(field).toHaveAccessibleDescription("10 or more");

    type(field, "3");
    expect(field).toHaveAccessibleDescription("Out of range: 10 or more");
    fireEvent.blur(field);
    expect(onCommit).toHaveBeenLastCalledWith(10);

    type(field, "5000");
    fireEvent.blur(field);
    expect(onCommit).toHaveBeenLastCalledWith(5000);
  });

  it("asks a phone for its number pad only where no value is negative", () => {
    // The pad has no minus key: on a field that goes below zero it made -5 impossible to type.
    render(
      <>
        <NumberField aria-label="Tempo" value={120} min={40} max={300} onCommit={jest.fn()} />
        <NumberField aria-label="Level" value={0.5} min={0} max={1} integer={false} onCommit={jest.fn()} />
        <NumberField aria-label="Transpose" value={0} min={-24} max={24} onCommit={jest.fn()} />
        <NumberField aria-label="X" value={0} onCommit={jest.fn()} />
      </>,
    );

    expect(screen.getByRole("spinbutton", { name: "Tempo" })).toHaveAttribute("inputmode", "numeric");
    expect(screen.getByRole("spinbutton", { name: "Level" })).toHaveAttribute("inputmode", "decimal");
    expect(screen.getByRole("spinbutton", { name: "Transpose" })).not.toHaveAttribute("inputmode");
    expect(screen.getByRole("spinbutton", { name: "X" })).not.toHaveAttribute("inputmode");
  });

  it("rounds to a whole number unless told that fractions are wanted", () => {
    const whole = mount();
    type(whole.field, "99.6");
    fireEvent.blur(whole.field);
    expect(whole.onCommit).toHaveBeenCalledWith(100);
  });

  it("keeps a fraction when the field takes them", () => {
    const { onCommit, field } = mount({ integer: false, value: 0.5, min: 0, max: 1, step: 0.05 });

    type(field, "0.25");
    fireEvent.blur(field);

    expect(onCommit).toHaveBeenCalledWith(0.25);
  });

  it("treats an emptied or unreadable field as no edit", () => {
    const { onCommit, field } = mount();

    fireEvent.focus(field);
    fireEvent.change(field, { target: { value: "" } });
    fireEvent.blur(field);

    expect(onCommit).not.toHaveBeenCalled();
    expect(field.value).toBe("120");
  });

  it("does not commit a value that was typed and is what it already was", () => {
    const { onCommit, field } = mount();

    type(field, "120");
    fireEvent.blur(field);

    expect(onCommit).not.toHaveBeenCalled();
  });

  it("steps at once on the arrow keys, each press a commit, never past the range", () => {
    const { onCommit, field } = mount({ value: 299 });

    fireEvent.keyDown(field, { key: "ArrowUp" });
    expect(onCommit).toHaveBeenLastCalledWith(300);

    // The parent has not re-rendered with 300 in this test, so step from the draft-free value again.
    onCommit.mockClear();
    fireEvent.keyDown(field, { key: "ArrowDown" });
    expect(onCommit).toHaveBeenLastCalledWith(298);
  });

  it("does not step past the maximum", () => {
    const { onCommit, field } = mount({ value: 300 });

    fireEvent.keyDown(field, { key: "ArrowUp" });

    expect(onCommit).not.toHaveBeenCalled();
  });

  it("follows a value changed from outside while it is not being edited", () => {
    const onCommit = jest.fn();
    const { rerender } = render(<NumberField aria-label="Tempo" value={120} min={40} max={300} onCommit={onCommit} />);

    rerender(<NumberField aria-label="Tempo" value={150} min={40} max={300} onCommit={onCommit} />);

    expect((screen.getByRole("spinbutton", { name: "Tempo" }) as HTMLInputElement).value).toBe("150");
  });

  it("takes no edits when disabled", () => {
    const { field } = mount({ disabled: true });

    expect(field).toBeDisabled();
  });
});
