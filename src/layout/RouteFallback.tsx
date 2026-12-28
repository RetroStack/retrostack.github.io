/**
 * Route Fallback
 *
 * What a route shows while its page is not there yet: the site's header, the
 * place where the page's title goes, and a line that says the page is
 * loading.
 *
 * A page that reads the address (`useSearchParams`) is written into the
 * static export as its Suspense fallback and nothing else. With
 * `fallback={null}` such a page was an empty document until its script ran:
 * no header, nothing to read, and nothing at all for a browser without
 * JavaScript.
 *
 * @module layout/RouteFallback
 */
import { Container } from "@/core/components/Container";
import { Header } from "@/layout/views/Header";

export function RouteFallback() {
  return (
    <div className="min-h-screen flex flex-col safe-top">
      <Header />
      <main id="main-content" className="flex-1 bg-retro-dark pt-24 pb-12">
        <Container>
          {/* Where the title goes, so the page does not jump when it arrives. */}
          <div aria-hidden="true" className="h-8 sm:h-9 w-64 max-w-full rounded bg-retro-grid/30 mb-4" />
          <p role="status" className="text-sm text-gray-400">
            Loading…
          </p>
        </Container>
      </main>
    </div>
  );
}
