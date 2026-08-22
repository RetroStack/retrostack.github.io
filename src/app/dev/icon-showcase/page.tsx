/**
 * Icon Showcase Page
 *
 * Displays all centralized icons with their names for reference.
 *
 * @module app/dev/icon-showcase/page
 */
import { Metadata } from "next";
import { IconShowcaseView } from "./IconShowcaseView";

export const metadata: Metadata = {
  title: "Icon Showcase | RetroStack Dev",
  description: "Browse all available icons in the RetroStack design system",
  robots: { index: false, follow: false },
};

export default function IconShowcasePage() {
  return <IconShowcaseView />;
}
