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
      register: jest.fn().mockResolvedValue({ update: jest.fn() }),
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
