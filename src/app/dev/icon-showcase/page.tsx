/**
 * Icon Showcase Page
 *
 * Displays all centralized icons with their names for reference.
 *
 * @module app/dev/icon-showcase/page
 */
import { Metadata } from "next";
import { Page as IconShowcaseView } from "@/dev/icon-showcase/Page";

export const metadata: Metadata = {
  // Its own title, whole: the site's template is for the pages visitors are sent to.
  title: { absolute: "Icon Showcase | RetroStack Dev" },
  description: "Browse all available icons in the RetroStack design system",
  robots: { index: false, follow: false },
};

export default function IconShowcasePage() {
  return <IconShowcaseView />;
}
