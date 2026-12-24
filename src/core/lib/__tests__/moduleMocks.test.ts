/**
 * The shared module mocks, used here as a suite uses them.
 */
jest.mock("@/core/components/toast/useToast", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").toastModule());
jest.mock("@/core/lib/download", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").downloadModule());
jest.mock("next/navigation", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").navigationModule("/tools/demo"));

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useToast } from "@/core/components/toast/useToast";
import { triggerDownload } from "@/core/lib/download";
import { downloads, navigation, toasts } from "./moduleMocks";

beforeEach(() => {
  toasts.length = 0;
  downloads.length = 0;
  navigation.push.mockClear();
  navigation.searchParams = new URLSearchParams();
});

describe("toastModule", () => {
  it("records every kind of toast, in the order shown", () => {
    const toast = useToast();
    toast.success("Saved");
    toast.error("Could not save");
    toast.warning("Nearly full");
    toast.info("Copied");
    toast.showToast("Done");
    toast.showToast("Gone", "error");

    expect(toasts).toEqual([
      { kind: "success", message: "Saved" },
      { kind: "error", message: "Could not save" },
      { kind: "warning", message: "Nearly full" },
      { kind: "info", message: "Copied" },
      { kind: "info", message: "Done" },
      { kind: "error", message: "Gone" },
    ]);
  });

  it("gives a new object on every call, as a context value can be", () => {
    expect(useToast()).not.toBe(useToast());
  });
});

describe("downloadModule", () => {
  it("records the file where the browser would have saved it", () => {
    const blob = new Blob(["abc"], { type: "text/plain" });

    triggerDownload(blob, "notes.txt");

    expect(downloads).toEqual([{ blob, name: "notes.txt" }]);
  });
});

describe("navigationModule", () => {
  it("reports the page it was given, and the search a suite sets", () => {
    expect(usePathname()).toBe("/tools/demo");
    expect(useSearchParams().toString()).toBe("");

    navigation.searchParams = new URLSearchParams("id=7");

    expect(useSearchParams().get("id")).toBe("7");
  });

  it("routes through spies the suite can read, on a router that stays the same object", () => {
    useRouter().push("/tools/demo/edit?id=7");

    expect(navigation.push).toHaveBeenCalledWith("/tools/demo/edit?id=7");
    expect(useRouter()).toBe(useRouter());
  });
});

/*
 * Why a suite that resets modules keeps its own mock: what is required again
 * after the reset records into a new copy of the recorders, and the suite's
 * import still points at the old one.
 */
describe("after jest.resetModules()", () => {
  it("a module required again records where the suite is not looking", () => {
    jest.resetModules();
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- a second copy, as a re-required page gets
    const again = require("@/core/components/toast/useToast") as typeof import("@/core/components/toast/useToast");

    again.useToast().success("Saved");

    expect(toasts).toEqual([]);
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- the copy the toast went to
    expect((require("./moduleMocks") as typeof import("./moduleMocks")).toasts).toEqual([{ kind: "success", message: "Saved" }]);
  });
});
