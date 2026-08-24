/**
 * The desktop dropdown opened only on mouse hover: its trigger was a plain
 * link with no ARIA state, so keyboard and touch users could not reach the
 * nine tool links at all. These tests pin the disclosure behaviour.
 */

import { render, screen, fireEvent } from "@testing-library/react";
import { Navigation } from "@/layout/menu/Navigation";

jest.mock("next/link", () => {
  const Link = ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  );
  Link.displayName = "Link";
  return Link;
});

describe("Navigation dropdown accessibility", () => {
  it("exposes the Tools menu behind a real button with ARIA state", () => {
    render(<Navigation />);

    const toggle = screen.getByRole("button", { name: /open tools menu/i });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(toggle).toHaveAttribute("aria-controls", "nav-menu-tools");
    expect(screen.queryByRole("link", { name: /character rom editor/i })).not.toBeInTheDocument();
  });

  it("opens and closes from the keyboard-operable button", () => {
    render(<Navigation />);

    const toggle = screen.getByRole("button", { name: /open tools menu/i });
    fireEvent.click(toggle);

    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("link", { name: /character rom editor/i })).toBeInTheDocument();

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
  });

  it("closes on Escape", () => {
    render(<Navigation />);

    const toggle = screen.getByRole("button", { name: /open tools menu/i });
    fireEvent.click(toggle);
    expect(screen.getByRole("link", { name: /character rom editor/i })).toBeInTheDocument();

    fireEvent.keyDown(toggle, { key: "Escape" });
    expect(screen.queryByRole("link", { name: /character rom editor/i })).not.toBeInTheDocument();
  });

  it("keeps the hub link as a plain link", () => {
    render(<Navigation />);
    expect(screen.getByRole("link", { name: /^tools$/i })).toHaveAttribute("href", "/tools");
  });
});
