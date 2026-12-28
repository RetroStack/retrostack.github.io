/**
 * The onboarding tour as a dialog.
 *
 * It was an overlay with no role. Nothing put the focus in it, so its own
 * keys (Escape, the arrows) did nothing until it was clicked, Tab went on
 * through the page it covers, and the page's shortcuts kept answering behind
 * it.
 */
import { useState } from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { OnboardingTour } from "../OnboardingTour";
import { GridSelectIcon, TransformIcon } from "../icons/OnboardingIcons";
import { ShieldCheckIcon } from "../icons/StatusIcons";
import { SearchIcon } from "../icons/ViewIcons";

const STEPS = [
  { id: "one", title: "Welcome", description: "The first step" },
  { id: "two", title: "Your Library", description: "The second step" },
  { id: "three", title: "All Set", description: "The last step" },
];

/** A page with a button that starts the tour, as a library page has. */
function Host({ onSkipped }: { onSkipped?: () => void }) {
  const [step, setStep] = useState<number | null>(null);
  return (
    <>
      <button onClick={() => setStep(0)}>Take the tour</button>
      <a href="#behind">A link on the page behind</a>
      <OnboardingTour
        isActive={step !== null}
        currentStep={step === null ? null : (STEPS[step] as never)}
        stepIndex={step ?? 0}
        totalSteps={STEPS.length}
        isFirstStep={step === 0}
        isLastStep={step === STEPS.length - 1}
        onNext={() => setStep((now) => (now === null || now === STEPS.length - 1 ? null : now + 1))}
        onPrev={() => setStep((now) => (now ? now - 1 : now))}
        onSkip={() => {
          onSkipped?.();
          setStep(null);
        }}
      />
    </>
  );
}

// jsdom lays nothing out, so nothing has an `offsetParent`, which is how the focus trap tells what can be seen.
const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetParent");
beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, "offsetParent", {
    configurable: true,
    get(this: HTMLElement) {
      return this.parentNode;
    },
  });
});
afterAll(() => {
  if (original) Object.defineProperty(HTMLElement.prototype, "offsetParent", original);
});

async function start() {
  const user = userEvent.setup();
  const onSkipped = jest.fn();
  render(<Host onSkipped={onSkipped} />);
  const opener = screen.getByRole("button", { name: "Take the tour" });
  await user.click(opener);
  const tour = await screen.findByRole("dialog");
  // The focus moves in on the next frame.
  await waitFor(() => expect(tour.contains(document.activeElement)).toBe(true));
  return { user, opener, tour, onSkipped };
}

describe("the onboarding tour", () => {
  it("is a modal dialog, named by the step it is on", async () => {
    const { user, tour } = await start();

    expect(tour).toHaveAttribute("aria-modal", "true");
    expect(tour).toHaveAccessibleName("Welcome");

    await user.keyboard("{ArrowRight}");

    expect(screen.getByRole("dialog")).toHaveAccessibleName("Your Library");
  });

  it("takes the focus when it opens, on Next, so that its keys work without a click", async () => {
    const { user } = await start();

    // On Next and not on Skip Tour, which comes first: Enter straight away would end the tour.
    expect(screen.getByRole("button", { name: "Next" })).toHaveFocus();

    await user.keyboard("{Enter}");
    expect(screen.getByRole("heading", { name: "Your Library" })).toBeInTheDocument();

    await user.keyboard("{ArrowLeft}");
    expect(screen.getByRole("heading", { name: "Welcome" })).toBeInTheDocument();
  });

  it("keeps Tab inside it, in both directions", async () => {
    const { user, tour } = await start();
    const behind = screen.getByRole("link", { name: "A link on the page behind" });

    for (let press = 0; press < 8; press++) {
      await user.tab();
      expect(tour.contains(document.activeElement)).toBe(true);
    }
    for (let press = 0; press < 8; press++) {
      await user.tab({ shift: true });
      expect(tour.contains(document.activeElement)).toBe(true);
    }
    expect(behind).not.toHaveFocus();
  });

  it("closes on Escape and gives the focus back to what opened it", async () => {
    const { user, opener, onSkipped } = await start();

    await user.keyboard("{Escape}");

    expect(onSkipped).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(opener).toHaveFocus();
  });

  it("gives the focus back when its last step is done", async () => {
    const { user, opener } = await start();

    await user.keyboard("{Enter}{Enter}");
    expect(screen.getByRole("button", { name: "Get Started" })).toHaveFocus();
    await user.keyboard("{Enter}");

    await act(async () => {});
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(opener).toHaveFocus();
  });
});

/*
 * The tour chose a step's picture by how far through it was, from a list
 * that was the Character ROM Editor's: the Binary ROM Editor's sixth step,
 * Selecting Data, showed the picture for transforms, and its Checksum
 * Verification a download tray.
 */
describe("a step's picture", () => {
  /** The picture the tour draws for a step, as its outline. */
  function pictureOf(step: { icon?: string }, stepIndex: number) {
    const view = render(
      <OnboardingTour isActive currentStep={{ id: "step", title: "A Step", description: "What it is", ...step } as never} stepIndex={stepIndex} totalSteps={13} isFirstStep={false} isLastStep={false} onNext={jest.fn()} onPrev={jest.fn()} onSkip={jest.fn()} />,
    );
    const drawn = view.container.querySelector("svg")?.innerHTML ?? null;
    view.unmount();
    return drawn;
  }
  const outlineOf = (icon: React.ReactElement) => {
    const view = render(icon);
    const drawn = view.container.querySelector("svg")!.innerHTML;
    view.unmount();
    return drawn;
  };

  it("is the one the step names, wherever the step is in the tour", () => {
    expect(pictureOf({ icon: "verify" }, 8)).toBe(outlineOf(<ShieldCheckIcon />));
    expect(pictureOf({ icon: "verify" }, 2)).toBe(outlineOf(<ShieldCheckIcon />));
    expect(pictureOf({ icon: "search" }, 6)).toBe(outlineOf(<SearchIcon />));
  });

  it("is not chosen by the step's place: a sixth step that names selection is not drawn as transforms", () => {
    expect(pictureOf({ icon: "select" }, 5)).toBe(outlineOf(<GridSelectIcon />));
    expect(pictureOf({ icon: "select" }, 5)).not.toBe(outlineOf(<TransformIcon />));
  });

  it("is left out for a step that names none", () => {
    expect(pictureOf({}, 0)).toBeNull();
  });
});

/*
 * The tour's card fades and grows in, by a class of its own that the
 * stylesheet's reduced-motion rules do not name: it moved whatever the
 * viewer had asked for.
 */
describe("the tour's fade, for someone who asked for less motion", () => {
  it("is switched off by the tour's own styles", async () => {
    const user = userEvent.setup();
    render(<Host />);
    await user.click(screen.getByRole("button", { name: "Take the tour" }));

    const styles = [...document.querySelectorAll("style")].map((style) => style.textContent ?? "").join("\n");
    const reduced = /@media \(prefers-reduced-motion: reduce\) \{\s*\.animate-fade-in \{\s*animation: none;/.exec(styles);
    expect(reduced).not.toBeNull();
  });
});

