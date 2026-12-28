import { render as renderPage, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { ToastProvider } from "@/core/components/toast/ToastProvider";
import { HARNESS_GUIDE_URL } from "@/tools/schematics/lib/harness/harnessLink";
import { Opening, Page } from "@/tools/schematics/views/harness/Page";

jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
const replace = jest.fn();
let mockSearch = new URLSearchParams();
// The path as well: the page's footer marks the link to the page that is open.
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn(), replace, prefetch: jest.fn() }),
  useSearchParams: () => mockSearch,
  usePathname: () => "/tools/schematics/harness/",
}));

beforeEach(() => {
  replace.mockClear();
});

/** As in the app, inside the providers the page's layout needs. */
const render = (ui: ReactElement) => renderPage(<ToastProvider>{ui}</ToastProvider>);

function open(search: string) {
  mockSearch = new URLSearchParams(search);
  const leave = jest.fn();
  render(<Page leave={leave} />);
  return leave;
}

describe("the test harness link page", () => {
  it("opens a diagnosis link's board in the viewer, in place of itself", () => {
    const leave = open("?v=1&b=g&p=Z1-3&s=E_");
    expect(replace).toHaveBeenCalledWith("/tools/schematics/trs80-model-i-g-e1/?mark=suspect%3AZ1&mark=tested-good%3AZ2&mark=not-reached%3AZ3&panes=board");
    expect(leave).not.toHaveBeenCalled();
    expect(screen.getByText("Opening the board...")).toBeInTheDocument();
  });

  it("leads the harness's Help code to the user guide", () => {
    const leave = open("");
    expect(leave).toHaveBeenCalledWith(HARNESS_GUIDE_URL);
    expect(replace).not.toHaveBeenCalled();
  });

  it("says why it cannot read a link, and offers the board without the diagnosis and the guide", () => {
    const leave = open("?v=2&b=i&p=Z1&s=A");
    expect(screen.getByText("This link was made by a newer test harness than this site can read.")).toBeInTheDocument();
    // Next.js adds the trailing slash from the site's config, which jest does not load.
    expect(screen.getByRole("link", { name: "Open the TRS-80 Model I Expansion Interface Rev D without the diagnosis" })).toHaveAttribute(
      "href",
      expect.stringMatching(/^\/tools\/schematics\/trs80-model-i-expansion-interface-rev-d\/?$/),
    );
    expect(screen.getByRole("link", { name: "the test harness user guide (opens in a new tab)" })).toHaveAttribute("href", HARNESS_GUIDE_URL);
    expect(replace).not.toHaveBeenCalled();
    expect(leave).not.toHaveBeenCalled();
  });

  it("offers no board where the link names none it knows", () => {
    open("?v=1&b=x&p=Z1&s=A");
    expect(screen.getByText("This link names a board this site does not know: x.")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /without the diagnosis/ })).toBeNull();
  });

  it("links to the guide while it opens, for a browser without JavaScript", () => {
    render(<Opening />);
    expect(screen.getByRole("link", { name: "the test harness user guide (opens in a new tab)" })).toHaveAttribute("target", "_blank");
  });
});
