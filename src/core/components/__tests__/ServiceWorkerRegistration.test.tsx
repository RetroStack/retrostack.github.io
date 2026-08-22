import { render } from "@testing-library/react";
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

    expect(mockShowToast).toHaveBeenCalledWith(expect.stringMatching(/new version/i), "info");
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
