/**
 * copyText and readText: "copied" is said only when it was.
 */
import { copyText, readText } from "../clipboard";

type Clipboard = { writeText?: jest.Mock; readText?: jest.Mock } | undefined;

function withClipboard(clipboard: Clipboard) {
  Object.defineProperty(navigator, "clipboard", { value: clipboard, configurable: true });
}
function withExecCommand(answer: boolean | (() => boolean)) {
  const exec = jest.fn(typeof answer === "function" ? answer : () => answer);
  Object.defineProperty(document, "execCommand", { value: exec, configurable: true });
  return exec;
}
function withSecureContext(secure: boolean) {
  Object.defineProperty(window, "isSecureContext", { value: secure, configurable: true });
}

afterEach(() => {
  withClipboard(undefined);
  withSecureContext(true);
  Object.defineProperty(document, "execCommand", { value: undefined, configurable: true });
});

describe("copyText", () => {
  it("copies through the clipboard, and says so", async () => {
    const writeText = jest.fn().mockResolvedValue(undefined);
    withClipboard({ writeText });
    const exec = withExecCommand(true);

    await expect(copyText("JEDEC")).resolves.toEqual({ ok: true });

    expect(writeText).toHaveBeenCalledWith("JEDEC");
    expect(exec).not.toHaveBeenCalled();
  });

  it("falls back when the clipboard refuses, and believes the fallback's answer", async () => {
    withClipboard({ writeText: jest.fn().mockRejectedValue(new DOMException("Document is not focused.", "NotAllowedError")) });
    let copied = "";
    const exec = withExecCommand(() => {
      copied = document.querySelector("textarea")?.value ?? "";
      return true;
    });

    await expect(copyText("https://example.test/#share=abc")).resolves.toEqual({ ok: true });

    expect(exec).toHaveBeenCalledWith("copy");
    // The text was in a field in the document at the time, and the field is gone again.
    expect(copied).toBe("https://example.test/#share=abc");
    expect(document.querySelector("textarea")).toBeNull();
  });

  it("says it failed when the clipboard refuses and the fallback copies nothing", async () => {
    // Three fallbacks ran execCommand and showed "Copied" whatever it answered.
    withClipboard({ writeText: jest.fn().mockRejectedValue(new Error("denied")) });
    withExecCommand(false);

    await expect(copyText("x")).resolves.toEqual({ ok: false, reason: "refused", message: "The browser refused access to the clipboard." });
  });

  it("says it failed when the fallback throws", async () => {
    withClipboard({ writeText: jest.fn().mockRejectedValue(new Error("denied")) });
    withExecCommand(() => {
      throw new Error("not supported");
    });

    await expect(copyText("x")).resolves.toMatchObject({ ok: false, reason: "refused" });
    expect(document.querySelector("textarea")).toBeNull();
  });

  it("uses the fallback where there is no clipboard at all", async () => {
    withClipboard(undefined);
    withExecCommand(true);

    await expect(copyText("x")).resolves.toEqual({ ok: true });
  });

  it("says why there is no clipboard: the page is not served securely", async () => {
    withClipboard(undefined);
    withExecCommand(false);
    withSecureContext(false);

    await expect(copyText("x")).resolves.toEqual({
      ok: false,
      reason: "insecure",
      message: "Clipboard access needs a secure context (https:// or localhost).",
    });
  });

  it("says the browser has none where the page is secure and still has no clipboard", async () => {
    withClipboard(undefined);
    withExecCommand(false);

    await expect(copyText("x")).resolves.toMatchObject({ ok: false, reason: "unavailable", message: "Clipboard access is unavailable in this browser." });
  });
});

describe("readText", () => {
  it("reads the clipboard's text", async () => {
    withClipboard({ readText: jest.fn().mockResolvedValue("3E 01") });

    await expect(readText()).resolves.toEqual({ ok: true, text: "3E 01" });
  });

  it("says why it could not", async () => {
    withClipboard({ readText: jest.fn().mockRejectedValue(new DOMException("denied", "NotAllowedError")) });
    await expect(readText()).resolves.toMatchObject({ ok: false, reason: "refused" });

    withClipboard(undefined);
    withSecureContext(false);
    await expect(readText()).resolves.toMatchObject({ ok: false, reason: "insecure" });
  });
});
