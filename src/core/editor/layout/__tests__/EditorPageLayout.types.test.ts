/**
 * Type-level checks for EditorPageLayout's props. These never run assertions;
 * they fail the build (via `npm run typecheck`) if the contract regresses.
 */
import type { EditorPageLayoutProps } from "../EditorPageLayout";

// responsiveConfig is required: a props object without it is not assignable.
type WithoutResponsiveConfig = Omit<EditorPageLayoutProps, "responsiveConfig">;
// @ts-expect-error responsiveConfig is required
const _missing: EditorPageLayoutProps = {} as WithoutResponsiveConfig;

// A complete props object with responsiveConfig is assignable.
const _present: Pick<EditorPageLayoutProps, "responsiveConfig"> = { responsiveConfig: {} };

void _missing;
void _present;

it("compiles the type-level checks", () => {
  expect(true).toBe(true);
});
