/**
 * A file the user chose that cannot be read.
 */
import "@/tools/ide/testing/dom-setup";
import { readFileBytes, reportFileReadError } from "@/tools/ide/lib/read-file";
import { useToastStore } from "@/tools/ide/store/toast-store";

describe("a file that cannot be read", () => {
  it("is named in the reason", async () => {
    const gone = new File([], "gone.cas");
    Object.defineProperty(gone, "arrayBuffer", { value: () => Promise.reject(new DOMException("The file could not be found.", "NotFoundError")) });

    await expect(readFileBytes(gone)).rejects.toThrow('Could not read "gone.cas": The file could not be found.');
  });

  it("is told in a toast, and what was caught is logged with it", () => {
    // The toast was the whole of it: nothing reached the console.
    const logged = jest.spyOn(console, "error").mockImplementation(() => undefined);
    useToastStore.setState({ toasts: [] });
    const caught = new Error('Could not read "gone.cas": The file could not be found.');

    reportFileReadError(caught);

    expect(useToastStore.getState().toasts.map((toast) => toast.message)).toEqual(['Could not read "gone.cas": The file could not be found.']);
    expect(logged.mock.calls).toEqual([["[ide] a file could not be read", caught]]);
    logged.mockRestore();
  });
});
