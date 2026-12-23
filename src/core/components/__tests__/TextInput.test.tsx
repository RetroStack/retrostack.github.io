/**
 * TextInput: one text field, where the same class string was written out at
 * every field.
 */
import { createRef } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { TextInput, textInputClasses } from "../TextInput";

/** What every field carried before there was one component: its look must not move. */
const AS_IT_WAS =
  "w-full px-3 py-2 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white placeholder-gray-400 focus:outline-none focus:border-retro-cyan";

const classesOf = (value: string) => value.split(/\s+/).filter(Boolean).sort();

describe("TextInput", () => {
  it("has the classes every text field had", () => {
    render(<TextInput aria-label="Name" />);

    expect(classesOf(screen.getByRole("textbox", { name: "Name" }).className)).toEqual(classesOf(AS_IT_WAS));
    expect(classesOf(`w-full ${textInputClasses}`)).toEqual(classesOf(AS_IT_WAS));
  });

  it("adds what a field needs on top, and loses nothing for it", () => {
    render(<TextInput aria-label="Name" className="transition-colors" />);

    expect(classesOf(screen.getByRole("textbox", { name: "Name" }).className)).toEqual(
      classesOf(`${AS_IT_WAS} transition-colors`),
    );
  });

  it("is an input in every other way: its value, its events, its attributes", () => {
    const onChange = jest.fn();
    render(<TextInput aria-label="Name" value="Alpha" onChange={onChange} placeholder="A name" maxLength={40} disabled={false} />);
    const field = screen.getByRole("textbox", { name: "Name" }) as HTMLInputElement;

    expect(field.value).toBe("Alpha");
    expect(field).toHaveAttribute("placeholder", "A name");
    expect(field).toHaveAttribute("maxlength", "40");
    fireEvent.change(field, { target: { value: "Beta" } });
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it("takes the type it is given", () => {
    render(<TextInput aria-label="Count" type="number" defaultValue={3} />);

    expect(screen.getByRole("spinbutton", { name: "Count" })).toHaveAttribute("type", "number");
  });

  it("hands its element to a ref", () => {
    const ref = createRef<HTMLInputElement>();
    render(<TextInput aria-label="Name" ref={ref} />);

    expect(ref.current).toBe(screen.getByRole("textbox", { name: "Name" }));
  });
});
