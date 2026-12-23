import { expect, test as base } from "@playwright/test";
import { collectPageErrors } from "./pageErrors";

/** What the page's own listener puts in front of a refusal, so the console listener can tell it from the rest. */
const REFUSAL = "[csp] ";

/**
 * `test`, with the page watched for what no case asks about.
 *
 * A spec asserts on what it drives. An exception nothing caught, or something
 * the content security policy refused, fails nothing unless it happens to
 * break that. The agent specs are the ones CI runs against the static export,
 * the only build that carries the policy, so they are the ones that can see a
 * refusal - and they did not look. What the policy refuses while a page loads
 * is `static-export-csp.spec.ts`'s; this sees what a tool call sets off
 * afterwards: a worker started, a file built, a download.
 *
 * Either fails the case. Console errors are attached to the report and fail
 * nothing: a 404 the page handles is logged as one.
 */
export const test = base.extend<{ watchedPage: void }>({
  watchedPage: [
    async ({ page }, use, testInfo) => {
      const thrown = collectPageErrors(page);
      const refused = new Set<string>();
      const logged: string[] = [];
      page.on("console", (message) => {
        const text = message.text();
        // A page under two policies is refused by each, hence a set.
        if (text.startsWith(REFUSAL)) refused.add(text.slice(REFUSAL.length));
        else if (message.type() === "error") logged.push(text);
      });
      await page.addInitScript((mark) => {
        document.addEventListener("securitypolicyviolation", (event) => console.warn(`${mark}${event.effectiveDirective}: ${event.blockedURI}`));
      }, REFUSAL);

      await use();

      if (logged.length > 0) await testInfo.attach("console errors", { body: logged.join("\n"), contentType: "text/plain" });
      expect([...refused], "The content security policy refused something the page asked for").toEqual([]);
      expect(thrown, "The page threw an exception that nothing caught").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
