import type { Metadata } from "next";
import { NotFoundPage } from "@/layout/NotFoundPage";

export const metadata: Metadata = {
  title: "Page Not Found",
  description: "There is no page at this address.",
};

/** Every address the site has no page for. The static export writes it as 404.html. */
export default function NotFound() {
  return <NotFoundPage />;
}
