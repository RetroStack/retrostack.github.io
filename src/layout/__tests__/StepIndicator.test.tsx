/**
 * The wizard's step indicator, for someone who cannot see it.
 *
 * It was a row of circles: a step that was done showed a checkmark and no
 * name, nothing said which step the wizard was on, and a phone, with no room
 * for the labels, showed bare numbers. The import wizards drew the same row
 * from a second copy of it.
 */
import { fireEvent, render, screen, within } from "@testing-library/react";
import { StepIndicator } from "../StepIndicator";

const LABELS = ["Select", "Configure", "Preview", "Export"];
const steps = () => within(screen.getByRole("list", { name: "Progress" })).getAllByRole("listitem");

describe("the step indicator", () => {
  it("is a list of the steps, and marks the one the wizard is on", () => {
    render(<StepIndicator currentStep={2} totalSteps={4} labels={LABELS} />);

    expect(steps()).toHaveLength(4);
    expect(steps().map((step) => step.getAttribute("aria-current"))).toEqual([null, "step", null, null]);
  });

  it("names every step, and says of one behind a checkmark that it is done", () => {
    render(<StepIndicator currentStep={3} totalSteps={4} labels={LABELS} />);

    expect(steps()[0]).toHaveTextContent("Step 1: Select, done");
    expect(steps()[1]).toHaveTextContent("Step 2: Configure, done");
    expect(steps()[2]).toHaveTextContent("Step 3: Preview");
    expect(steps()[2]).not.toHaveTextContent("done");
    expect(steps()[3]).toHaveTextContent("Step 4: Export");
  });

  it("tells a phone, which has no room for the labels, which step of how many this is", () => {
    render(<StepIndicator currentStep={2} totalSteps={4} labels={LABELS} />);

    expect(screen.getByText("Step 2 of 4")).toBeInTheDocument();
  });

  // The import wizards' steps cannot be clicked. They were circles there, and a row of buttons that can never be pressed here.
  it("draws no buttons where no step can be clicked", () => {
    render(<StepIndicator currentStep={2} totalSteps={4} labels={LABELS} />);

    expect(screen.queryAllByRole("button")).toHaveLength(0);
  });
});

describe("a step indicator whose steps can be clicked", () => {
  const mount = (allowFutureSteps = false) => {
    const onStepClick = jest.fn();
    render(<StepIndicator currentStep={2} totalSteps={4} labels={LABELS} clickable onStepClick={onStepClick} allowFutureSteps={allowFutureSteps} />);
    return onStepClick;
  };

  it("names each step's button as the list names the step", () => {
    mount();

    expect(screen.getByRole("button", { name: "Step 1: Select, done" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Step 2: Configure" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Step 3: Preview" })).toBeDisabled();
  });

  it("goes back to a step that is done, and not on to one that is not", () => {
    const onStepClick = mount();

    fireEvent.click(screen.getByRole("button", { name: "Step 1: Select, done" }));
    expect(onStepClick).toHaveBeenCalledWith(1);

    fireEvent.click(screen.getByRole("button", { name: "Step 3: Preview" }));
    expect(onStepClick).toHaveBeenCalledTimes(1);
  });

  it("goes on to a later step where the wizard allows it", () => {
    const onStepClick = mount(true);

    fireEvent.click(screen.getByRole("button", { name: "Step 4: Export" }));

    expect(onStepClick).toHaveBeenCalledWith(4);
  });
});
