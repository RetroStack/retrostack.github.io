/**
 * Storage failures used to be swallowed by bare `catch {}` at ~20 sites, so a full quota
 * was indistinguishable from a successful save and the user's only copy of their program
 * vanished on the next reload. These pin the reporting path.
 */
import "@/tools/ide/testing/dom-setup";
import { render, screen, fireEvent } from "@testing-library/react";
import { saveSource, saveSettings, loadSettings, loadNamedSource } from "@/tools/ide/lib/persistence";
import { reportStorageFailure, resetStorageReports } from "@/tools/ide/lib/storage-report";
import { useToastStore } from "@/tools/ide/store/toast-store";
import ToastContainer from "@/tools/ide/components/ui/ToastContainer";

/** Chrome/Edge shape. */
function quotaDomException(): DOMException {
  return new DOMException("exceeded", "QuotaExceededError");
}

/** Firefox shape — a plain Error, since DOMException codes are not settable. */
function firefoxQuotaError(): Error {
  return Object.assign(new Error("persistent storage maximum size reached"), {
    name: "NS_ERROR_DOM_QUOTA_REACHED",
    code: 1014,
  });
}

describe("storage failure classification", () => {
  let setItem: ReturnType<typeof jest.spyOn>;

  beforeEach(() => {
    resetStorageReports();
  });

  afterEach(() => {
    setItem?.mockRestore();
  });

  it("reports a Chrome quota error as kind 'quota'", () => {
    setItem = jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw quotaDomException();
    });
    const result = saveSource("trs80-model1", "; program\n");
    expect(result.ok).toBe(false);
    expect(result.ok === false && result.kind).toBe("quota");
  });

  it("reports a Firefox quota error as kind 'quota' too", () => {
    // Firefox uses a different exception name and code entirely; classifying only the
    // Chrome spelling would leave Firefox users with silent data loss.
    setItem = jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw firefoxQuotaError();
    });
    const result = saveSource("trs80-model1", "; program\n");
    expect(result.ok === false && result.kind).toBe("quota");
  });

  it("distinguishes an unavailable store from a full one", () => {
    setItem = jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("blocked", "SecurityError");
    });
    const result = saveSettings({ cpu: "z80", syntaxVariant: "z80-zilog", machineId: "x" });
    expect(result.ok === false && result.kind).toBe("unavailable");
  });

  it("returns ok when the write succeeds", () => {
    expect(saveSource("trs80-model1", "; fine\n")).toEqual({ ok: true });
  });
});

describe("storage failure reporting", () => {
  beforeEach(() => {
    resetStorageReports();
  });

  it("raises exactly one toast for a repeated failure in the same context", () => {
    // Auto-save runs on a 500ms debounce, so a wedged quota would otherwise raise a
    // toast on every keystroke pause.
    const failure = { ok: false as const, kind: "quota" as const, message: "Full." };
    reportStorageFailure(failure, "your program");
    reportStorageFailure(failure, "your program");
    reportStorageFailure(failure, "your program");
    expect(useToastStore.getState().toasts).toHaveLength(1);
  });

  it("logs what was caught, once, beside the toast", () => {
    // A screenshot of the toast was all there was to send: the exception went nowhere.
    const logged = jest.spyOn(console, "error").mockImplementation(() => undefined);
    const caught = new DOMException("exceeded", "QuotaExceededError");
    const failure = { ok: false as const, kind: "quota" as const, message: "Full.", cause: caught };

    reportStorageFailure(failure, "your program");
    reportStorageFailure(failure, "your program");

    expect(logged.mock.calls).toEqual([["[ide] your program could not be saved (quota)", caught]]);
    logged.mockRestore();
  });

  it("reports again after a success clears the context", () => {
    const failure = { ok: false as const, kind: "quota" as const, message: "Full." };
    reportStorageFailure(failure, "your program");
    reportStorageFailure({ ok: true }, "your program");
    reportStorageFailure(failure, "your program");
    expect(useToastStore.getState().toasts).toHaveLength(2);
  });

  /*
   * The toast read "Browser storage is full. your saved layouts was not
   * saved.": a sentence that began in lower case, and a plural with "was".
   */
  describe("what it says", () => {
    const failure = { ok: false as const, kind: "unavailable" as const, message: "Browser storage is unavailable." };
    const said = () => useToastStore.getState().toasts.at(-1)?.message;

    it("begins the second sentence with a capital", () => {
      reportStorageFailure(failure, "your program");
      expect(said()).toBe("Browser storage is unavailable. Your program was not saved.");
    });

    it("says were of more than one thing", () => {
      reportStorageFailure(failure, "your saved layouts", { plural: true });
      expect(said()).toBe("Browser storage is unavailable. Your saved layouts were not saved.");
    });

    it("leaves a name in quotes as it is", () => {
      reportStorageFailure(failure, '"demo"');
      expect(said()).toBe('Browser storage is unavailable. "demo" was not saved.');
    });

    it("ends with how to make room, when the store is full", () => {
      reportStorageFailure({ ok: false, kind: "quota", message: "Browser storage is full." }, "your program");
      expect(said()).toBe("Browser storage is full. Your program was not saved. Delete saved programs (Load ▸ ×) or export your work to free space.");
    });
  });

  it("keeps separate contexts separate", () => {
    const failure = { ok: false as const, kind: "quota" as const, message: "Full." };
    reportStorageFailure(failure, "your program");
    reportStorageFailure(failure, "your layout");
    expect(useToastStore.getState().toasts).toHaveLength(2);
  });
});

describe("error toasts", () => {
  it("do not auto-dismiss, unlike info and success", () => {
    jest.useFakeTimers();
    try {
      useToastStore.getState().addToast("saved", "success");
      useToastStore.getState().addToast("storage is full", "error");
      expect(useToastStore.getState().toasts).toHaveLength(2);

      jest.advanceTimersByTime(10_000);

      const left = useToastStore.getState().toasts;
      expect(left).toHaveLength(1);
      expect(left[0].type).toBe("error");
    } finally {
      jest.useRealTimers();
    }
  });

  it("render a dismiss control, since they never expire on their own", () => {
    useToastStore.getState().addToast("storage is full", "error");
    render(<ToastContainer />);
    fireEvent.click(screen.getByLabelText("Dismiss"));
    expect(useToastStore.getState().toasts).toHaveLength(0);
  });
});

describe("a toast with a key", () => {
  beforeEach(() => useToastStore.setState({ toasts: [] }));
  const shown = () => useToastStore.getState().toasts.map((toast) => `${toast.type}: ${toast.message}`);

  it("takes the place of the one before it with that key, of whatever type", () => {
    // Each build said its piece and the pieces piled up: three "Assembly: 2 errors", none of them the latest.
    useToastStore.getState().addToast("Assembly: 2 errors", "error", { key: "build" });
    useToastStore.getState().addToast("Assembly: 1 error", "error", { key: "build" });
    expect(shown()).toEqual(["error: Assembly: 1 error"]);

    useToastStore.getState().addToast("Assembled (3 bytes)", "success", { key: "build" });
    expect(shown()).toEqual(["success: Assembled (3 bytes)"]);
  });

  it("leaves toasts with another key, or none, where they are", () => {
    useToastStore.getState().addToast("Your program was not saved.", "error");
    useToastStore.getState().addToast("Assembly: 1 error", "error", { key: "build" });
    useToastStore.getState().addToast("Assembled (3 bytes)", "success", { key: "build" });

    expect(shown()).toEqual(["error: Your program was not saved.", "success: Assembled (3 bytes)"]);
  });
});

describe("corrupt stored values", () => {
  it("discards settings whose shape does not match, rather than returning garbage", () => {
    const logged = jest.spyOn(console, "error").mockImplementation(() => undefined);
    localStorage.setItem("retrostack-ide-settings", JSON.stringify({ cpu: 42 }));
    expect(loadSettings()).toBeNull();
    // Something the user stored is being dropped: an error, where it was a warning under another prefix.
    expect(logged).toHaveBeenCalledWith("[ide] the value stored at retrostack-ide-settings is not what was expected there, and was not used");
    logged.mockRestore();
  });

  it("discards unparseable JSON", () => {
    const logged = jest.spyOn(console, "error").mockImplementation(() => undefined);
    localStorage.setItem("retrostack-ide-saved:broken", "{not json");
    expect(loadNamedSource("broken")).toBeNull();
    expect(logged).toHaveBeenCalledWith("[ide] the value stored at retrostack-ide-saved:broken could not be parsed, and was not used", expect.any(SyntaxError));
    logged.mockRestore();
  });

  it("round-trips a well-formed value", () => {
    saveSettings({ cpu: "m6502", syntaxVariant: "m6502-standard", machineId: "c64" });
    expect(loadSettings()).toEqual({
      cpu: "m6502",
      syntaxVariant: "m6502-standard",
      machineId: "c64",
    });
  });
});
