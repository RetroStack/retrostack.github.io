"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { PageLayout } from "@/layout/PageLayout";
import { decodeHarnessLink, HARNESS_GUIDE_URL } from "@/tools/schematics/lib/harness/harnessLink";
import { hostedProjectHref, SCHEMATICS_PATH } from "@/tools/schematics/lib/library/projectItems";
import { NewTabLink } from "@/core/components/NewTabLink";

const LINK = "text-retro-cyan underline underline-offset-2 hover:text-text-primary";

function GuideLink() {
  return (
    <NewTabLink href={HARNESS_GUIDE_URL} className={LINK}>
      the test harness user guide
    </NewTabLink>
  );
}

/** What the page shows while it moves on, and all it shows without JavaScript. */
export function Opening() {
  return (
    <PageLayout title="Test Harness Link" titleColor="amber" backUrl={`${SCHEMATICS_PATH}/`} backText="KiCad Viewer">
      <p className="text-text-secondary">Opening the board...</p>
      <p className="mt-4 text-text-secondary">
        Nothing happens? Read <GuideLink />.
      </p>
    </PageLayout>
  );
}

/**
 * /h/, the TRS-80 Model I Test Harness's short link. A diagnosis link opens its board in the KiCad
 * Viewer with every part marked; a bare link, the harness's Help code, leads to the user guide; a
 * link this site cannot read says why in one sentence. `leave` goes to another site (injected for
 * tests).
 */
export function Page({ leave = (url: string) => window.location.replace(url) }: { leave?: (url: string) => void }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  // Read once: the link is what the harness wrote, whatever happens to the address after.
  const [link] = useState(() => decodeHarnessLink(searchParams.toString()));

  useEffect(() => {
    if (link.kind === "board") router.replace(link.href);
    else if (link.kind === "guide") leave(HARNESS_GUIDE_URL);
  }, [link, router, leave]);

  if (link.kind !== "problem") return <Opening />;
  return (
    <PageLayout title="Test Harness Link" titleColor="amber" backUrl={`${SCHEMATICS_PATH}/`} backText="KiCad Viewer">
      <p className="text-text-primary">{link.reason}</p>
      <ul className="mt-4 space-y-2 text-text-secondary">
        {link.board && (
          <li>
            <Link href={hostedProjectHref(link.board.projectId)} className={LINK}>
              Open the {link.board.name} without the diagnosis
            </Link>
          </li>
        )}
        <li>
          Or read <GuideLink />.
        </li>
      </ul>
    </PageLayout>
  );
}
