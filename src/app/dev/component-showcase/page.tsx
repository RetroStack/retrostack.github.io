/**
 * Component Showcase Page
 *
 * Displays all reusable UI components with interactive examples.
 *
 * @module app/dev/component-showcase/page
 */
import { Metadata } from "next";
import { ComponentShowcaseView } from "./ComponentShowcaseView";

export const metadata: Metadata = {
  title: "Component Showcase | RetroStack Dev",
  description: "Browse all reusable UI components in the RetroStack design system",
  robots: { index: false, follow: false },
};

export default function ComponentShowcasePage() {
  return <ComponentShowcaseView />;
}
