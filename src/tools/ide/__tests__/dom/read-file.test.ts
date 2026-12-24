/**
 * Reading a user-chosen file must report failure. Eight FileReader sites shipped with an
 * onload and no onerror (two logged to the console), so a read that failed — a file removed
 * between pick and read, a detached drive — left the UI waiting for nothing.
 */
import "@/tools/ide/testing/dom-setup";
import { readFileBytes, reportFileReadError } from "@/tools/ide/lib/read-file";
import { useToastStore } from "@/tools/ide/store/toast-store";

describe("readFileBytes", () => {
  it("resolves to the file's bytes", async () => {
    const file = new File([new Uint8Array([1, 2, 3])], "a.bin");
    expect(await readFileBytes(file)).toEqual(new Uint8Array([1, 2, 3]));
  });

  it("names the file and the reason when the read fails", async () => {
    const gone = { name: "gone.bin", arrayBuffer: () => Promise.reject(new Error("NotReadableError")) } as unknown as File;
    await expect(readFileBytes(gone)).rejects.toThrow(/"gone\.bin".*NotReadableError/);
  });

  it("reportFileReadError surfaces the message as an error toast", () => {
    reportFileReadError(new Error('Could not read "x.bin": boom'));
    expect(useToastStore.getState().toasts.at(-1)).toMatchObject({ type: "error", message: 'Could not read "x.bin": boom' });
  });
});
