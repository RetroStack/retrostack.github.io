/**
 * Saying that a suite did not run
 *
 * Some suites need files that are not in the repository: machine ROMs, the
 * pinned KiCad sources, the corpus's committed artifacts. Without them the
 * suite is skipped, and a skipped suite reads as a passing one unless it says
 * otherwise. Each of them warned in its own words on the console, where CI's
 * log buries it. This says it once, and in GitHub Actions also raises a
 * warning annotation, which the run's summary lists.
 *
 * Test-only. Nothing in the app imports it.
 *
 * @module core/lib/testing/skippedSuite
 */

export function announceSkippedSuite(suite: string, reason: string): void {
  const message = `${suite} DID NOT RUN: ${reason}`;
  console.warn(`[skipped] ${message}`);
  if (process.env.GITHUB_ACTIONS) {
    // A workflow command. It ends at the first line break, so the message is one line.
    process.stdout.write(`::warning title=Suite skipped::${message.replace(/\s*\n\s*/g, " ")}\n`);
  }
}
