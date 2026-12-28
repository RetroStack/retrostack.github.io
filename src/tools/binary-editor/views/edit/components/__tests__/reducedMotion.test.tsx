/**
 * The search results' scroll, for someone who asked for less motion.
 *
 * The stylesheet's reduced-motion rules cannot reach a scroll that a script
 * starts, and the current match glided into view whatever the setting was.
 */
let reducedMotion = false;
jest.mock("@/core/hooks/useMediaQuery", () => ({
  ...jest.requireActual("@/core/hooks/useMediaQuery"),
  usePrefersReducedMotion: () => reducedMotion,
}));

import { render } from "@testing-library/react";
import { DEFAULT_SEARCH_QUERY, type SearchResults } from "@/tools/binary-editor/lib/types";
import { SearchResultsPanel } from "../SearchResultsPanel";

const scrolled = jest.fn();
const real = Element.prototype.scrollIntoView;

beforeEach(() => {
  reducedMotion = false;
  scrolled.mockClear();
  Element.prototype.scrollIntoView = scrolled;
});
afterEach(() => {
  Element.prototype.scrollIntoView = real;
});

const found: SearchResults = {
  query: { ...DEFAULT_SEARCH_QUERY, pattern: "AA" },
  matches: Array.from({ length: 5 }, (_, index) => ({ offset: index * 4, length: 2 })),
  currentIndex: 2,
  searchTime: 1,
  truncated: false,
};
const mount = () => render(<SearchResultsPanel results={found} currentIndex={2} onNext={() => {}} onPrevious={() => {}} onGoToMatch={() => {}} onClose={() => {}} variant="sidebar" />);

it("glides the current match into view", () => {
  mount();

  expect(scrolled).toHaveBeenCalledWith(expect.objectContaining({ behavior: "smooth" }));
});

it("brings it into view at once for someone who asked for less motion", () => {
  reducedMotion = true;
  mount();

  expect(scrolled).toHaveBeenCalledWith(expect.objectContaining({ behavior: "auto" }));
  expect(scrolled).not.toHaveBeenCalledWith(expect.objectContaining({ behavior: "smooth" }));
});
