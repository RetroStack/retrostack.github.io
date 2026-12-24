/*
 * The words of a failed page, from what the page is. Eighteen routes each
 * wrote a title and a sentence of their own to the same pattern, and eleven
 * wrote none and said only "Something went wrong".
 */
import { errorWords } from "../errorWords";

describe("errorWords", () => {
  it("heads the failure with what failed, in Title Case and without its article", () => {
    expect(errorWords("the character library").title).toBe("Character Library Error");
    expect(errorWords("the ROM export tool").title).toBe("ROM Export Tool Error");
    expect(errorWords("the KiCad project import").title).toBe("KiCad Project Import Error");
  });

  it("says it encountered an error, in a sentence that starts with a capital", () => {
    expect(errorWords("the character library").message).toBe("The character library encountered an error.");
  });

  it("takes a name as it is", () => {
    expect(errorWords("Chiptune Studio")).toMatchObject({ title: "Chiptune Studio Error", message: "Chiptune Studio encountered an error." });
  });

  it("asks to try again, unless there is something better to say", () => {
    expect(errorWords("the song library").hint).toBe("Please try again.");
    expect(errorWords("the character editor", "Your work may have been auto-saved.").hint).toBe("Your work may have been auto-saved.");
  });
});
