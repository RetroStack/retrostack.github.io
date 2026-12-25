/**
 * Component Showcase Page
 *
 * Displays all reusable UI components with interactive examples.
 *
 * @module app/dev/component-showcase/page
 */
import { Metadata } from "next";
import { Page as ComponentShowcaseView } from "@/dev/component-showcase/Page";

export const metadata: Metadata = {
  // Its own title, whole: the site's template is for the pages visitors are sent to.
  title: { absolute: "Component Showcase | RetroStack Dev" },
  description: "Browse all reusable UI components in the RetroStack design system",
  robots: { index: false, follow: false },
};

export default function ComponentShowcasePage() {
  return <ComponentShowcaseView />;
}
