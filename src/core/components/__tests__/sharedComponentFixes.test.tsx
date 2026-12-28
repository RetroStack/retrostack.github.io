/**
 * Five small faults in components every tool shares, each with what a person
 * saw: a tour that skipped a step, a tooltip that opened on a pointer that had
 * gone, a tag that vanished, a tips section that would not close, and a
 * "None" that could not clear the last selected item.
 */
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { OnboardingTour } from "../OnboardingTour";
import { SelectionModeBar } from "../SelectionModeBar";
import { TagInput } from "../TagInput";
import { Tooltip } from "../Tooltip";
import { TipsOverlayBase } from "../tips/TipsOverlayBase";

jest.mock("@/core/hooks/useFocusTrap", () => ({ useFocusTrap: () => ({ current: null }) }));

describe("the onboarding tour", () => {
  function open() {
    const onNext = jest.fn();
    const onPrev = jest.fn();
    render(
      <OnboardingTour
        isActive
        currentStep={{ id: "one", title: "Welcome", description: "The first step" } as never}
        stepIndex={0}
        totalSteps={3}
        isFirstStep
        isLastStep={false}
        onNext={onNext}
        onPrev={onPrev}
        onSkip={jest.fn()}
      />,
    );
    return { onNext, onPrev, user: userEvent.setup() };
  }

  // Enter on the Next button is that button's own key. The tour took it as well, and went on two steps.
  it("goes on one step for Enter on its Next button, not two", async () => {
    const { onNext, user } = open();
    screen.getByRole("button", { name: /next/i }).focus();

    await user.keyboard("{Enter}");

    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it("still goes on for Enter and the arrow keys with nothing in it focused", () => {
    const { onNext, onPrev } = open();
    const tour = screen.getByText("Welcome").closest("[tabindex]") as HTMLElement;

    fireEvent.keyDown(tour, { key: "Enter" });
    fireEvent.keyDown(tour, { key: "ArrowRight" });
    fireEvent.keyDown(tour, { key: "ArrowLeft" });

    expect(onNext).toHaveBeenCalledTimes(2);
    expect(onPrev).toHaveBeenCalledTimes(1);
  });

  it("keeps the arrow keys working from its buttons, which have no use of their own for them", () => {
    const { onNext } = open();

    fireEvent.keyDown(screen.getByRole("button", { name: /next/i }), { key: "ArrowRight" });

    expect(onNext).toHaveBeenCalledTimes(1);
  });
});

describe("a tooltip", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  /*
   * A button that is focused and then hovered asks for its tooltip twice.
   * Each asking started a timer and only the last was remembered, so leaving
   * cancelled one and the other opened the tooltip over a pointer long gone.
   */
  it("stays closed after the pointer has left, however many times it was asked for", () => {
    render(
      <Tooltip content="Save">
        <button>save</button>
      </Tooltip>,
    );
    const trigger = screen.getByRole("button", { name: "save" }).parentElement as HTMLElement;

    fireEvent.focus(trigger);
    fireEvent.mouseEnter(trigger);
    fireEvent.mouseLeave(trigger);
    fireEvent.blur(trigger);
    act(() => {
      jest.advanceTimersByTime(2000);
    });

    expect(screen.queryByRole("tooltip")).toBeNull();
  });
});

describe("the tag input", () => {
  // Text typed and not yet turned into a tag was dropped when the field was left: the form saved without it.
  it("keeps what was typed as a tag when the field is left", () => {
    const onTagsChange = jest.fn();
    render(<TagInput tags={["one"]} onTagsChange={onTagsChange} />);
    const field = screen.getByRole("textbox");
    fireEvent.change(field, { target: { value: "two" } });

    fireEvent.blur(field);

    expect(onTagsChange).toHaveBeenCalledWith(["one", "two"]);
  });

  it("still tells a caller of its own that the field was left", () => {
    const onBlur = jest.fn();
    render(<TagInput tags={[]} onTagsChange={jest.fn()} onBlur={onBlur} />);

    fireEvent.blur(screen.getByRole("textbox"));

    expect(onBlur).toHaveBeenCalledTimes(1);
  });

  it("adds nothing for a field left empty", () => {
    const onTagsChange = jest.fn();
    render(<TagInput tags={["one"]} onTagsChange={onTagsChange} />);

    fireEvent.blur(screen.getByRole("textbox"));

    expect(onTagsChange).not.toHaveBeenCalled();
  });
});

describe("the tag input, while a word is being composed", () => {
  // Enter chooses a candidate from an input method. Taken as "add", it made a tag of half a word.
  it("does not make a tag of the Enter that chooses a candidate", () => {
    const onTagsChange = jest.fn();
    render(<TagInput tags={[]} onTagsChange={onTagsChange} />);
    const field = screen.getByRole("textbox");
    fireEvent.change(field, { target: { value: "レト" } });

    fireEvent.keyDown(field, { key: "Enter", isComposing: true });
    fireEvent.keyDown(field, { key: "Enter", keyCode: 229 });
    expect(onTagsChange).not.toHaveBeenCalled();

    fireEvent.keyDown(field, { key: "Enter" });
    expect(onTagsChange).toHaveBeenCalledWith(["レト"]);
  });
});

describe("the tips overlay", () => {
  const categories = [
    { id: "basics", title: "Basics", icon: "a", tips: [] },
    { id: "more", title: "More", icon: "b", tips: [] },
  ];
  const overlay = (isOpen: boolean, expanded: string[], onToggleCategory: (id: string) => void) => (
    <TipsOverlayBase
      isOpen={isOpen}
      onClose={jest.fn()}
      categories={categories as never}
      renderCategoryIcon={() => null}
      autoShowEnabled={false}
      onAutoShowChange={jest.fn()}
      expandedCategories={expanded}
      onToggleCategory={onToggleCategory}
    />
  );

  // Every tool's overlay was the dialog "Tips and Tricks", whatever its heading said.
  it("is a dialog named by the title it shows", () => {
    const view = render(overlay(true, ["basics"], jest.fn()));
    expect(screen.getByRole("dialog", { name: "Tips & Tricks" })).toBeInTheDocument();

    view.rerender(<TipsOverlayBase {...overlay(true, ["basics"], jest.fn()).props} title="Chiptune Tips" />);
    expect(screen.getByRole("dialog", { name: "Chiptune Tips" })).toBeInTheDocument();
  });

  /*
   * With nothing expanded the overlay opens its first section. It did so
   * whenever nothing was expanded, so closing the last open section opened
   * the first again: one section could never be shut.
   */
  it("opens its first section when it opens, and leaves alone a reader who then closes every one", () => {
    const onToggleCategory = jest.fn();
    const view = render(overlay(true, [], onToggleCategory));
    expect(onToggleCategory.mock.calls).toEqual([["basics"]]);

    // The section it opened, and then the reader closing it again.
    view.rerender(overlay(true, ["basics"], onToggleCategory));
    view.rerender(overlay(true, [], onToggleCategory));

    expect(onToggleCategory).toHaveBeenCalledTimes(1);
  });

  it("opens its first section again the next time it is opened", () => {
    const onToggleCategory = jest.fn();
    const view = render(overlay(true, [], onToggleCategory));
    view.rerender(overlay(false, [], onToggleCategory));

    view.rerender(overlay(true, [], onToggleCategory));

    expect(onToggleCategory).toHaveBeenCalledTimes(2);
  });
});

describe("the selection bar's None", () => {
  const bar = (selectionCount: number, minSelection?: number) => (
    <SelectionModeBar
      isVisible
      selectionCount={selectionCount}
      totalItems={10}
      onSelectAll={jest.fn()}
      onClearSelection={jest.fn()}
      onExitMode={jest.fn()}
      {...(minSelection === undefined ? {} : { minSelection })}
    />
  );

  // It was disabled at one selected, as if a list could not have none: the last item could not be let go.
  it("clears the last selected item, where a list may have none selected", () => {
    const view = render(bar(1));
    expect(screen.getByRole("button", { name: "None" })).toBeEnabled();

    view.rerender(bar(0));
    expect(screen.getByRole("button", { name: "None" })).toBeDisabled();
  });

  it("stops at the fewest a list must keep, where it must keep some", () => {
    const view = render(bar(2, 1));
    expect(screen.getByRole("button", { name: "None" })).toBeEnabled();

    view.rerender(bar(1, 1));
    expect(screen.getByRole("button", { name: "None" })).toBeDisabled();
  });
});
