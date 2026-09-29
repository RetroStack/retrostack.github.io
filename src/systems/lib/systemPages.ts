/**
 * The system pages that exist, by category. A category page lists its pages
 * as sub-page cards, in place of its "Coming Soon" badge.
 */

export interface SystemPageLink {
  label: string;
  href: string;
  description: string;
}

export const COMPUTER_PAGES: SystemPageLink[] = [
  {
    label: "TRS-80 Model I",
    href: "/systems/computers/trs80-model-i",
    description: "The Z80 machine of 1977: its hardware, how its boards differ, and RetroStack's KiCad replicas of them",
  },
];
