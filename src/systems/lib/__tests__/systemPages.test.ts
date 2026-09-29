/** @jest-environment node */
import { existsSync } from "node:fs";
import path from "node:path";
import { COMPUTER_PAGES } from "@/systems/lib/systemPages";

describe("the system pages", () => {
  it("each open a route under their category", () => {
    for (const page of COMPUTER_PAGES) {
      expect(page.href.startsWith("/systems/computers/")).toBe(true);
      expect(existsSync(path.join(process.cwd(), "src/app", page.href, "page.tsx"))).toBe(true);
    }
  });
});
