import { render, screen } from "@testing-library/react";
import { Page } from "../Page";
import { getComponentBySlug } from "@/resources/catalog/lib/catalog";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn() }),
  usePathname: () => "/resources/components/74ls138",
}));

jest.mock("@/layout/PageLayout", () => ({
  PageLayout: ({ title, children }: { title: string; children: React.ReactNode }) => (
    <div>
      <h1>{title}</h1>
      {children}
    </div>
  ),
}));

describe("Component detail view", () => {
  const entry = getComponentBySlug("74ls138")!;

  it("renders the pinout as package graphic and table", () => {
    render(<Page entry={entry} />);

    expect(screen.getByRole("heading", { name: "74LS138" })).toBeInTheDocument();
    expect(screen.getByText(`DIP-${entry.pinCount} Pinout`)).toBeInTheDocument();
    // Pin 16 of the '138 is VCC - appears in the SVG and the table
    expect(screen.getAllByText("VCC").length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText("GND").length).toBeGreaterThanOrEqual(2);
  });

  it("lists vendor part numbers and vetted datasheet links", () => {
    render(<Page entry={entry} />);

    expect(screen.getByText("Part Numbers")).toBeInTheDocument();
    expect(screen.getByText("SN74LS138")).toBeInTheDocument();
    for (const link of entry.datasheets) {
      expect(screen.getByRole("link", { name: new RegExp(new URL(link.url).hostname.replace(/^www\./, "")) })).toHaveAttribute(
        "href",
        link.url,
      );
    }
  });

  it("shows unconfirmed provenance badges on seeded sections", () => {
    render(<Page entry={entry} />);

    const badges = screen.getAllByText(/Unconfirmed · medium ·/);
    expect(badges.length).toBeGreaterThanOrEqual(2);
  });

  it("deep-links implemented parts into the logic simulator", () => {
    render(<Page entry={entry} />);

    expect(screen.getByRole("link", { name: /Open in Logic Simulator/ })).toHaveAttribute(
      "href",
      "/tools/logic/devices?device=74LS138",
    );
  });
});
