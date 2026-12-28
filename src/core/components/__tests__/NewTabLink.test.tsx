/**
 * A link that opens in a new tab says so, and hands the page it opens no
 * handle on this one.
 */
import { render, screen } from "@testing-library/react";
import { NewTabLink } from "../NewTabLink";

it("opens in a new tab, with no way back to the opener, and says so after its words", () => {
  render(<NewTabLink href="https://example.org/docs">The manual</NewTabLink>);

  const link = screen.getByRole("link", { name: "The manual (opens in a new tab)" });
  expect(link).toHaveAttribute("href", "https://example.org/docs");
  expect(link).toHaveAttribute("target", "_blank");
  expect(link).toHaveAttribute("rel", "noopener noreferrer");
  // The words drawn are the link's own.
  expect(link.querySelector(".sr-only")).toHaveTextContent("(opens in a new tab)");
  expect(link).not.toHaveTextContent("↗");
});

it("says so in its label where it has one, which is all that is read of an icon's link", () => {
  render(
    <NewTabLink href="https://example.org" aria-label="Source repository">
      <svg />
    </NewTabLink>,
  );

  const link = screen.getByRole("link", { name: "Source repository (opens in a new tab)" });
  expect(link.querySelector(".sr-only")).toBeNull();
});

it("draws an arrow for the eye where it is asked to, hidden from what is read", () => {
  render(
    <NewTabLink href="https://example.org" arrow className="text-retro-cyan">
      Datasheet
    </NewTabLink>,
  );

  const link = screen.getByRole("link", { name: "Datasheet (opens in a new tab)" });
  expect(link).toHaveTextContent("Datasheet ↗");
  expect(link).toHaveClass("text-retro-cyan");
});

it("keeps what else an anchor takes, and cannot be given another target or rel", () => {
  const onClick = jest.fn();
  render(
    <NewTabLink href="/tools/disassembler/" onClick={onClick} title="Disassembler" {...({ target: "_self", rel: "opener" } as object)}>
      Disassembler
    </NewTabLink>,
  );

  const link = screen.getByRole("link");
  link.click();
  expect(onClick).toHaveBeenCalledTimes(1);
  expect(link).toHaveAttribute("title", "Disassembler");
  expect(link).toHaveAttribute("target", "_blank");
  expect(link).toHaveAttribute("rel", "noopener noreferrer");
});
