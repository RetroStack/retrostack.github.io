/**
 * Where a "?" is the help key and where it is a character somebody is typing.
 */
import { isHelpKeyTarget } from "@/tools/ide/lib/shortcuts";

const inBody = (html: string) => {
  document.body.innerHTML = html;
  return document.body.querySelector("[data-here]") as HTMLElement;
};

afterEach(() => {
  document.body.innerHTML = "";
});

describe("the help key", () => {
  it("is the help key on the page, on a button and with no target at all", () => {
    expect(isHelpKeyTarget(document.body)).toBe(true);
    expect(isHelpKeyTarget(inBody("<button data-here>Run</button>"))).toBe(true);
    expect(isHelpKeyTarget(null)).toBe(true);
  });

  it.each([
    ["a text field", "<input data-here>"],
    ["a text area", "<textarea data-here></textarea>"],
    ["the editor", '<div class="monaco-editor"><div data-here></div></div>'],
    ["something that is a text box by its role", '<div role="textbox"><span data-here></span></div>'],
    ["the terminal, which takes what is typed for the machine's serial line", "<div data-takes-typing tabindex='0'><span data-here></span></div>"],
  ])("is a character in %s", (_where, html) => {
    expect(isHelpKeyTarget(inBody(html))).toBe(false);
  });
});
