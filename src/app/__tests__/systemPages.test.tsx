/**
 * The system pages' routes: the TRS-80 Model I page is built from the KiCad Viewer's committed
 * index, and the Computers page lists it.
 */
import { render, screen, within } from "@testing-library/react";
import type { ReactElement } from "react";
import ComputersPage from "@/app/systems/computers/page";
import Trs80ModelIPage from "@/app/systems/computers/trs80-model-i/page";
import { ToastProvider } from "@/core/components/toast/ToastProvider";
import { MODEL_I_BOARDS } from "@/systems/trs80-model-i/lib/boards";

jest.mock("next/navigation", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").navigationModule("/systems/computers"));

/** A page as the site shows it; its footer needs the toast provider. */
const renderPage = (page: ReactElement) => render(<ToastProvider>{page}</ToastProvider>);

describe("the TRS-80 Model I route", () => {
  it("shows a card for every Model I board, described by the viewer's index and opening its viewer page", () => {
    renderPage(<Trs80ModelIPage />);
    const cards = within(screen.getByRole("region", { name: "Schematics and PCBs" })).getAllByRole("article");
    expect(cards).toHaveLength(MODEL_I_BOARDS.length);
    const revG = within(cards[MODEL_I_BOARDS.findIndex((board) => board.projectId === "trs80-model-i-g-e1")]!);
    expect(revG.getByRole("heading", { name: "TRS-80 Model I Rev G" })).toBeInTheDocument();
    expect(revG.getByText("21 sheets · 230 parts · 373 nets · 230 footprints")).toBeInTheDocument();
    expect(revG.getByRole("link", { name: /RetroStack\/TRS-80-Model-I-G-E1 @ 4f668f4/ })).toHaveAttribute(
      "href",
      "https://github.com/RetroStack/TRS-80-Model-I-G-E1/tree/4f668f433abf0a06fecc2df054064d2e61a5aa2a/KiCAD",
    );
    expect(revG.getByRole("link", { name: "Open in the KiCad Viewer: TRS-80 Model I Rev G" }).getAttribute("href")).toMatch(/^\/tools\/schematics\/trs80-model-i-g-e1\/?$/);
  });

  it("fails the build rather than publish a card for a board the viewer does not host", async () => {
    await jest.isolateModulesAsync(async () => {
      jest.doMock("@/tools/schematics/lib/readProjectIndex", () => ({ readProjectIndex: () => ({ formatVersion: 1, kind: "index", projects: [] }) }));
      const { default: Page } = await import("@/app/systems/computers/trs80-model-i/page");
      expect(() => Page()).toThrow('The KiCad Viewer hosts no project "trs80-model-i-a-e1".');
    });
  });
});

describe("the Computers route", () => {
  it("lists the TRS-80 Model I page in place of Coming Soon", () => {
    renderPage(<ComputersPage />);
    expect(screen.getByRole("link", { name: /TRS-80 Model I/ }).getAttribute("href")).toMatch(/^\/systems\/computers\/trs80-model-i\/?$/);
    expect(screen.queryByText(/coming soon/i)).not.toBeInTheDocument();
  });
});
