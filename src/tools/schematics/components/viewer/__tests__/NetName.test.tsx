import { render, screen } from "@testing-library/react";
import { NetName } from "@/tools/schematics/components/viewer/NetName";

describe("NetName", () => {
  it("names wiring that carries no net name", () => {
    render(<NetName name="" />);
    expect(screen.getByText("unnamed wiring")).toBeInTheDocument();
  });

  it("resolves KiCad's escapes and draws an overbar where KiCad does", () => {
    const { container } = render(<NetName name="/CPU/~{RESET}{slash}CLK" />);
    expect(container.textContent).toBe("/CPU/RESET/CLK");
    expect(container.querySelector(".overline")?.textContent).toBe("RESET");
  });

  it("writes subscripts and superscripts as such", () => {
    const { container } = render(<NetName name="V_{CC}^{+}" />);
    expect(container.querySelector("sub")?.textContent).toBe("CC");
    expect(container.querySelector("sup")?.textContent).toBe("+");
  });
});
