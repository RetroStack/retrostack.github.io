/*
 * What Files shows when an action fails, and what it keeps for the console.
 * A cause that was not the file system's own refusal became the fixed
 * sentence and was gone: "That could not be deleted." and no TypeError.
 */
import { VfsError } from "@/core/vfs/lib/errors";
import { failureText } from "../failures";

let logged: jest.SpyInstance;
beforeEach(() => {
  logged = jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => logged.mockRestore());

describe("failureText", () => {
  it("shows the sentence for a cause nobody expected, and logs that cause with what was being done", () => {
    const cause = new TypeError("node.path is undefined");

    expect(failureText(cause, "That could not be deleted.", 'delete "/Songs/intro.rsong.json"')).toBe("That could not be deleted.");
    expect(logged.mock.calls).toEqual([['[files] could not delete "/Songs/intro.rsong.json":', cause]]);
  });

  it("shows the file system's own reason, and logs nothing: a name in use is not a fault", () => {
    const refusal = new VfsError("EXISTS", 'A file named "intro.rsong.json" is already in this folder.', "/Songs/intro.rsong.json");

    expect(failureText(refusal, "That name could not be used.", 'rename "/Songs/outro.rsong.json"')).toBe('A file named "intro.rsong.json" is already in this folder.');
    expect(logged).not.toHaveBeenCalled();
  });
});
