/**
 * Not Found Page
 *
 * What an address with no page behind it shows: the site's header and footer,
 * what happened, the ways back into the site, and a report of the link that
 * led here. `src/app/not-found.tsx` routes every unknown address to it, and
 * the static export writes it out as `404.html`.
 *
 * @module layout/NotFoundPage
 */
import Link from "next/link";
import { NAV_ITEMS } from "@/core/lib/constants";
import { PageLayout } from "@/layout/PageLayout";
import { ReportLink } from "@/layout/menu/ReportLink";

/** What the navigation has (home and the hubs), and the files a visitor's own work is in. */
const WAYS_BACK = [...NAV_ITEMS.filter((item) => item.enabled).map(({ label, href }) => ({ label, href })), { label: "Files", href: "/tools/files" }];

export function NotFoundPage() {
  return (
    <PageLayout title="Page Not Found" titleColor="pink" backUrl="/" backText="Back to Home" containerSize="narrow">
      <p className="text-sm text-text-secondary">
        There is no page at this address. The link that brought you here may be out of date, or the address may have been mistyped.
      </p>

      <ul aria-label="Where to go from here" className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
        {WAYS_BACK.map((way) => (
          <li key={way.href}>
            <Link href={way.href} className="card-retro block p-4 font-ui text-sm uppercase tracking-wider text-retro-cyan hover-glow-cyan">
              {way.label}
            </Link>
          </li>
        ))}
      </ul>

      <p className="mt-6 text-sm text-text-secondary">
        If a link on this site led you here, it is broken:{" "}
        <ReportLink className="text-retro-cyan hover:text-retro-pink underline transition-colors">Report a Broken Link</ReportLink>
      </p>
    </PageLayout>
  );
}
