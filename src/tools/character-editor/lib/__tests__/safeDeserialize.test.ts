/**
 * A stored set that does not read.
 *
 * Five places drew such a set with no characters and said nothing, so a
 * damaged set looked like an empty one; the similarity search logged every
 * damaged set again on every search. One helper warns of a set once.
 */
import { safeDeserializeCharacters } from "../safeDeserialize";
import { calculateSimilarities } from "../similarity";
import { createMockCharacter, createMockSerializedCharacterSet } from "./testUtils";

const damaged = (id: string) => {
  const set = createMockSerializedCharacterSet({ metadata: { id, name: `Set ${id}` } });
  // Not base64, so the stored bytes cannot be read back.
  return { ...set, binaryData: "%%% not base64 %%%" };
};

describe("safeDeserializeCharacters", () => {
  let warn: jest.SpyInstance;
  beforeEach(() => {
    warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
  });
  afterEach(() => warn.mockRestore());

  it("gives a readable set's characters and says nothing", () => {
    const set = createMockSerializedCharacterSet({ metadata: { id: "fine", name: "Fine" } });

    expect(safeDeserializeCharacters(set).length).toBeGreaterThan(0);
    expect(warn).not.toHaveBeenCalled();
  });

  it("gives no characters for a set that does not read, and warns of it once however often it is asked", () => {
    const set = damaged("once-a");

    expect(safeDeserializeCharacters(set)).toEqual([]);
    expect(safeDeserializeCharacters(set)).toEqual([]);
    expect(safeDeserializeCharacters(set)).toEqual([]);

    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(
      '[character-editor] character set "Set once-a" (once-a) could not be read and is shown with no characters:',
      expect.anything(),
    );
  });

  it("warns of each damaged set by itself", () => {
    safeDeserializeCharacters(damaged("each-a"));
    safeDeserializeCharacters(damaged("each-b"));

    expect(warn).toHaveBeenCalledTimes(2);
  });

  it("is what the similarity search reads through: a damaged set is left out and warned of once over two searches", () => {
    const error = jest.spyOn(console, "error").mockImplementation(() => undefined);
    const source = [createMockCharacter()];
    const good = createMockSerializedCharacterSet({ metadata: { id: "sim-good", name: "Good" } });
    const library = [damaged("sim-bad"), good];

    const first = calculateSimilarities(source, good.config, library);
    const second = calculateSimilarities(source, good.config, library);

    expect(first.map((result) => result.characterSetId)).toEqual(["sim-good"]);
    expect(second.map((result) => result.characterSetId)).toEqual(["sim-good"]);
    expect(warn).toHaveBeenCalledTimes(1);
    // It was an error on every search, under no name.
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
  });
});
