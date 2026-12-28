/**
 * A link that opens in a new tab, and says so.
 *
 * A new tab is a surprise to somebody who cannot see it open: the Back button
 * stops working and nothing said why. Every such link on the site is this
 * one, so each says "(opens in a new tab)" to a screen reader, in its label
 * where it has one (an icon's link) and after its words otherwise. The arrow
 * is the same cue for the eye, for a link in running text.
 *
 * `rel` is always `noopener noreferrer`: the page that opens gets no handle
 * on this one.
 *
 * @module core/components/NewTabLink
 */
import type { AnchorHTMLAttributes, ReactNode, Ref } from "react";

/** The cue, as it is read out. */
export const NEW_TAB_CUE = "(opens in a new tab)";

export interface NewTabLinkProps extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "target" | "rel"> {
  href: string;
  ref?: Ref<HTMLAnchorElement>;
  /** Draw an arrow after the link's words: for a link in running text. */
  arrow?: boolean;
  children?: ReactNode;
}

export function NewTabLink({ arrow = false, children, "aria-label": label, ...anchor }: NewTabLinkProps) {
  return (
    <a {...anchor} target="_blank" rel="noopener noreferrer" aria-label={label === undefined ? undefined : `${label} ${NEW_TAB_CUE}`}>
      {children}
      {arrow && <span aria-hidden="true"> ↗</span>}
      {/* A label replaces what is inside the link, so the cue is in the label where there is one. */}
      {label === undefined && <span className="sr-only"> {NEW_TAB_CUE}</span>}
    </a>
  );
}
