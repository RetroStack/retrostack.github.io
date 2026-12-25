import type { Metadata } from "next";
import { ErrorBoundary } from "@/core/components/ErrorBoundary";
import { Page as IdeIconsView } from "@/tools/ide/views/icons/Page";

export const metadata: Metadata = {
  // Its own title, whole: the site's template is for the pages visitors are sent to.
  title: { absolute: "Assembly IDE Icons | RetroStack Dev" },
  description: "Reference sheet of the icons used by the assembly IDE.",
  robots: { index: false, follow: false },
};

export default function IdeIconsPage() {
  return (
    <ErrorBoundary subject="the icon sheet">
      <IdeIconsView />
    </ErrorBoundary>
  );
}
