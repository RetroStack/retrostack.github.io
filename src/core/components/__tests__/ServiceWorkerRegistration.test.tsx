import { render, waitFor } from "@testing-library/react";
import { ServiceWorkerRegistration } from "../ServiceWorkerRegistration";

const mockShowToast = jest.fn();

jest.mock("@/core/components/toast/useToast", () => ({
  useToast: () => ({ showToast: mockShowToast }),
}));

type Listener = () => void;

function installServiceWorkerStub(controller: object | null) {
  const listeners: Record<string, Listener> = {};
  Object.defineProperty(navigator, "serviceWorker", {
    configurable: true,
    value: {
      controller,
      addEventListener: (type: string, listener: Listener) => {
        listeners[type] = listener;
      },
      removeEventListener: jest.fn(),
      register: jest.fn().mockResolvedValue({ update: jest.fn().mockResolvedValue(undefined) }),
    },
  });
  return listeners;
}

describe("ServiceWorkerRegistration update notice", () => {
  beforeEach(() => {
    mockShowToast.mockClear();
    // The one-time "data is stored locally" toast is not under test here.
    localStorage.setItem("retrostack-storage-info-shown", "true");
  });

  afterEach(() => {
    // Each test installs its own stub; it stays in place so React's cleanup
    // can still remove the listener the component added.
    localStorage.clear();
  });

  it("stays quiet when the first worker takes control of a page that had none", () => {
    const listeners = installServiceWorkerStub(null);
    render(<ServiceWorkerRegistration />);

    listeners.controllerchange?.();

    expect(mockShowToast).not.toHaveBeenCalledWith(expect.stringMatching(/new version/i), expect.anything());
  });

  it("announces a new version when a page that already had a worker gets a new controller", () => {
    const listeners = installServiceWorkerStub({});
    render(<ServiceWorkerRegistration />);

    listeners.controllerchange?.();

    // It stays until it is answered, and offers the reload itself: it used to
    // be gone in four seconds, with nothing to press.
    expect(mockShowToast).toHaveBeenCalledWith(expect.stringMatching(/new version/i), "info", {
      duration: null,
      action: { label: "Reload", onClick: expect.any(Function) },
    });
  });
});

describe("ServiceWorkerRegistration with storage access denied", () => {
  const original = Object.getOwnPropertyDescriptor(window, "localStorage");

  beforeEach(() => {
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      get() {
        throw new DOMException("The operation is insecure.", "SecurityError");
      },
    });
  });

  afterEach(() => {
    if (original) Object.defineProperty(window, "localStorage", original);
  });

  it("mounts without throwing", () => {
    expect(() => render(<ServiceWorkerRegistration />)).not.toThrow();
  });
});

describe("ServiceWorkerRegistration under next dev", () => {
  const originalNodeEnv = process.env.NODE_ENV;

  function setNodeEnv(value: string | undefined) {
    Object.defineProperty(process.env, "NODE_ENV", { value, configurable: true, writable: true });
  }

  beforeEach(() => {
    setNodeEnv("development");
    localStorage.setItem("retrostack-storage-info-shown", "true");
  });

  afterEach(() => {
    setNodeEnv(originalNodeEnv);
    localStorage.clear();
  });

  it("removes any existing registration instead of registering", async () => {
    // Dev chunks are path-named, so a worker serving them cache-first would
    // keep every tab on the code it first loaded.
    const unregister = jest.fn();
    const register = jest.fn();
    Object.defineProperty(navigator, "serviceWorker", {
      configurable: true,
      value: {
        controller: null,
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
        register,
        getRegistrations: jest.fn().mockResolvedValue([{ unregister }]),
      },
    });

    render(<ServiceWorkerRegistration />);

    await waitFor(() => expect(unregister).toHaveBeenCalledTimes(1));
    expect(register).not.toHaveBeenCalled();
  });
});

/*
 * What a page load writes to the console. Asking for persistent storage is
 * answered yes or no by the browser, and both answers were written on every
 * load of every page: a console.log when granted, a console.warn when not,
 * which is a browser's ordinary decision and nothing the site did wrong.
 */
describe("ServiceWorkerRegistration and the console", () => {
  const realStorage = Object.getOwnPropertyDescriptor(navigator, "storage");
  const console_ = { log: jest.spyOn(console, "log"), warn: jest.spyOn(console, "warn"), error: jest.spyOn(console, "error"), debug: jest.spyOn(console, "debug") };

  function withPersistence(storage: Partial<StorageManager>) {
    Object.defineProperty(navigator, "storage", { configurable: true, value: storage });
  }

  beforeEach(() => {
    for (const spy of Object.values(console_)) spy.mockImplementation(() => {});
    for (const spy of Object.values(console_)) spy.mockClear();
    mockShowToast.mockClear();
    localStorage.setItem("retrostack-storage-info-shown", "true");
    installServiceWorkerStub(null);
  });
  afterEach(() => {
    if (realStorage) Object.defineProperty(navigator, "storage", realStorage);
    else Reflect.deleteProperty(navigator, "storage");
    localStorage.clear();
    window.history.replaceState(null, "", "/");
  });
  afterAll(() => {
    for (const spy of Object.values(console_)) spy.mockRestore();
  });

  const settled = () => new Promise((resolve) => setTimeout(resolve, 0));

  it.each([
    ["granted", true],
    ["not granted", false],
  ])("says nothing when persistent storage is %s", async (_, granted) => {
    const persist = jest.fn().mockResolvedValue(granted);
    withPersistence({ persisted: jest.fn().mockResolvedValue(false), persist });

    render(<ServiceWorkerRegistration />);
    await waitFor(() => expect(persist).toHaveBeenCalled());
    await settled();

    for (const spy of Object.values(console_)) expect(spy).not.toHaveBeenCalled();
  });

  it("says that storage was not granted to whoever asks with ?debug=storage", async () => {
    window.history.replaceState(null, "", "/?debug=storage");
    const persist = jest.fn().mockResolvedValue(false);
    withPersistence({ persisted: jest.fn().mockResolvedValue(false), persist });

    render(<ServiceWorkerRegistration />);
    await waitFor(() => expect(console_.debug).toHaveBeenCalledWith("[storage] persistent storage was not granted: the browser may evict this site's data under storage pressure"));
    expect(console_.warn).not.toHaveBeenCalled();
  });

  it("warns, and no more, when the browser cannot be asked", async () => {
    const refusal = new Error("The operation is insecure.");
    withPersistence({ persisted: jest.fn().mockRejectedValue(refusal), persist: jest.fn() });

    render(<ServiceWorkerRegistration />);

    await waitFor(() => expect(console_.warn).toHaveBeenCalledWith("[storage] persistent storage could not be asked for:", refusal));
    expect(console_.error).not.toHaveBeenCalled();
  });

  // Offline, the hourly check for a new worker rejects, and nothing caught it.
  it("catches an update check that fails, where it was an unhandled rejection every hour", async () => {
    jest.useFakeTimers();
    try {
      const failure = new TypeError("Failed to update a ServiceWorker: the network is down.");
      // Counts the handlers the component attaches to the check's promise.
      const caught = jest.fn();
      const update = jest.fn(() => {
        const attempt = Promise.reject(failure);
        const original = attempt.catch.bind(attempt);
        attempt.catch = ((handler: (reason: unknown) => unknown) => {
          caught();
          return original(handler);
        }) as typeof attempt.catch;
        // Seen by the test itself, so a missing catch fails the assertion below and not the process.
        original(() => {});
        return attempt;
      });
      (navigator.serviceWorker.register as jest.Mock).mockResolvedValue({ update });

      render(<ServiceWorkerRegistration />);
      await jest.advanceTimersByTimeAsync(0);
      await jest.advanceTimersByTimeAsync(60 * 60 * 1000);

      expect(update).toHaveBeenCalledTimes(1);
      expect(caught).toHaveBeenCalledTimes(1);
      expect(console_.error).not.toHaveBeenCalled();
    } finally {
      jest.useRealTimers();
    }
  });
});
