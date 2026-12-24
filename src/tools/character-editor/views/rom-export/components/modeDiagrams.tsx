/**
 * The ROM export wizard's layout modes, drawn: a small diagram of each for
 * the mode selector's list, and a large one for the explanation shown on
 * hover. They are drawings and hold no logic.
 */
import type { LayoutMode } from "@/tools/character-editor/lib/export/multiTypes";

/**
 * Mode icon components - small SVG diagrams representing each layout mode
 */
export const ModeIcons: Record<LayoutMode, React.ReactNode> = {
  pack: (
    <svg viewBox="0 0 36 20" className="w-9 h-5">
      {/* Three blocks tightly packed - no gaps, variable sizes */}
      <rect x="1" y="2" width="14" height="16" rx="1" className="fill-retro-cyan/70" />
      <text x="8" y="12" fontSize="6" className="fill-white font-medium" textAnchor="middle">
        A
      </text>
      <rect x="15" y="2" width="8" height="16" rx="1" className="fill-retro-pink/70" />
      <text x="19" y="12" fontSize="6" className="fill-white font-medium" textAnchor="middle">
        B
      </text>
      <rect x="23" y="2" width="12" height="16" rx="1" className="fill-retro-amber/70" />
      <text x="29" y="12" fontSize="6" className="fill-white font-medium" textAnchor="middle">
        C
      </text>
    </svg>
  ),
  slot: (
    <svg viewBox="0 0 36 20" className="w-9 h-5">
      {/* Fixed-size slots - equal widths, some with filler */}
      {/* Slot divider lines */}
      <line x1="12" y1="0" x2="12" y2="20" stroke="#4B5563" strokeWidth="0.5" strokeDasharray="2" />
      <line x1="24" y1="0" x2="24" y2="20" stroke="#4B5563" strokeWidth="0.5" strokeDasharray="2" />
      {/* Slot 1 - full */}
      <rect x="1" y="2" width="10" height="16" rx="1" className="fill-retro-cyan/70" />
      <text x="6" y="12" fontSize="5" className="fill-white font-medium" textAnchor="middle">
        A
      </text>
      {/* Slot 2 - with filler */}
      <rect x="13" y="2" width="10" height="10" rx="1" className="fill-retro-pink/70" />
      <text x="18" y="9" fontSize="5" className="fill-white font-medium" textAnchor="middle">
        B
      </text>
      <rect
        x="13"
        y="12"
        width="10"
        height="6"
        rx="1"
        className="fill-gray-600/40"
        strokeDasharray="2"
        stroke="#6B7280"
        strokeWidth="0.5"
      />
      {/* Slot 3 - full */}
      <rect x="25" y="2" width="10" height="16" rx="1" className="fill-retro-amber/70" />
      <text x="30" y="12" fontSize="5" className="fill-white font-medium" textAnchor="middle">
        C
      </text>
    </svg>
  ),
  "page-aligned": (
    <svg viewBox="0 0 36 20" className="w-9 h-5">
      {/* Page boundaries with aligned blocks */}
      {/* Page boundary markers */}
      <line x1="10" y1="0" x2="10" y2="20" stroke="#00f5ff" strokeWidth="0.5" strokeDasharray="1,2" />
      <line x1="20" y1="0" x2="20" y2="20" stroke="#00f5ff" strokeWidth="0.5" strokeDasharray="1,2" />
      <line x1="30" y1="0" x2="30" y2="20" stroke="#00f5ff" strokeWidth="0.5" strokeDasharray="1,2" />
      {/* Block A spans to boundary */}
      <rect x="1" y="3" width="6" height="14" rx="1" className="fill-retro-cyan/70" />
      <rect
        x="7"
        y="3"
        width="3"
        height="14"
        rx="0.5"
        className="fill-gray-600/30"
        strokeDasharray="1"
        stroke="#6B7280"
        strokeWidth="0.5"
      />
      {/* Block B spans past boundary */}
      <rect x="11" y="3" width="8" height="14" rx="1" className="fill-retro-pink/70" />
      <rect x="19" y="3" width="1" height="14" rx="0.5" className="fill-gray-600/30" />
      {/* Block C */}
      <rect x="21" y="3" width="7" height="14" rx="1" className="fill-retro-amber/70" />
      <rect
        x="28"
        y="3"
        width="2"
        height="14"
        rx="0.5"
        className="fill-gray-600/30"
        strokeDasharray="1"
        stroke="#6B7280"
        strokeWidth="0.5"
      />
    </svg>
  ),
  banked: (
    <svg viewBox="0 0 36 20" className="w-9 h-5">
      {/* Header + numbered banks */}
      <rect x="1" y="2" width="5" height="16" rx="1" className="fill-retro-violet/80" />
      <text x="3.5" y="11" fontSize="5" className="fill-white font-bold" textAnchor="middle">
        H
      </text>
      {/* Bank separators */}
      <line x1="6" y1="2" x2="6" y2="18" stroke="#9d4edd" strokeWidth="0.5" />
      {/* Banks with numbers */}
      <rect x="7" y="2" width="9" height="16" rx="1" className="fill-retro-cyan/70" />
      <text x="11.5" y="8" fontSize="4" className="fill-white/60" textAnchor="middle">
        Bank
      </text>
      <text x="11.5" y="14" fontSize="6" className="fill-white font-medium" textAnchor="middle">
        0
      </text>
      <rect x="17" y="2" width="9" height="16" rx="1" className="fill-retro-pink/70" />
      <text x="21.5" y="8" fontSize="4" className="fill-white/60" textAnchor="middle">
        Bank
      </text>
      <text x="21.5" y="14" fontSize="6" className="fill-white font-medium" textAnchor="middle">
        1
      </text>
      <rect x="27" y="2" width="8" height="16" rx="1" className="fill-retro-amber/70" />
      <text x="31" y="8" fontSize="4" className="fill-white/60" textAnchor="middle">
        Bank
      </text>
      <text x="31" y="14" fontSize="6" className="fill-white font-medium" textAnchor="middle">
        2
      </text>
    </svg>
  ),
  interleaved: (
    <svg viewBox="0 0 36 20" className="w-9 h-5">
      {/* Show interleave pattern A B A B with labels */}
      <rect x="1" y="2" width="4" height="16" rx="0.5" className="fill-retro-cyan/70" />
      <text x="3" y="12" fontSize="5" className="fill-white font-medium" textAnchor="middle">
        A
      </text>
      <rect x="5.5" y="2" width="4" height="16" rx="0.5" className="fill-retro-pink/70" />
      <text x="7.5" y="12" fontSize="5" className="fill-white font-medium" textAnchor="middle">
        B
      </text>
      <rect x="10" y="2" width="4" height="16" rx="0.5" className="fill-retro-cyan/70" />
      <text x="12" y="12" fontSize="5" className="fill-white font-medium" textAnchor="middle">
        A
      </text>
      <rect x="14.5" y="2" width="4" height="16" rx="0.5" className="fill-retro-pink/70" />
      <text x="16.5" y="12" fontSize="5" className="fill-white font-medium" textAnchor="middle">
        B
      </text>
      <rect x="19" y="2" width="4" height="16" rx="0.5" className="fill-retro-cyan/70" />
      <text x="21" y="12" fontSize="5" className="fill-white font-medium" textAnchor="middle">
        A
      </text>
      <rect x="23.5" y="2" width="4" height="16" rx="0.5" className="fill-retro-pink/70" />
      <text x="25.5" y="12" fontSize="5" className="fill-white font-medium" textAnchor="middle">
        B
      </text>
      {/* Ellipsis */}
      <text x="31" y="12" fontSize="8" className="fill-gray-500" textAnchor="middle">
        ...
      </text>
    </svg>
  ),
  mirrored: (
    <svg viewBox="0 0 36 20" className="w-9 h-5">
      {/* Single ROM repeated with copy arrows */}
      <rect x="1" y="2" width="8" height="16" rx="1" className="fill-retro-cyan/80" />
      <text x="5" y="12" fontSize="6" className="fill-white font-bold" textAnchor="middle">
        R
      </text>
      {/* Arrow */}
      <path d="M10 10 L13 10" stroke="#00f5ff" strokeWidth="1" />
      <path d="M12 8 L14 10 L12 12" stroke="#00f5ff" strokeWidth="1" fill="none" />
      {/* Copies with fading */}
      <rect x="15" y="2" width="8" height="16" rx="1" className="fill-retro-cyan/50" />
      <text x="19" y="12" fontSize="6" className="fill-white/70 font-medium" textAnchor="middle">
        R
      </text>
      <rect x="24" y="2" width="8" height="16" rx="1" className="fill-retro-cyan/30" />
      <text x="28" y="12" fontSize="6" className="fill-white/50 font-medium" textAnchor="middle">
        R
      </text>
      {/* Ellipsis */}
      <text x="34" y="12" fontSize="6" className="fill-gray-500">
        ...
      </text>
    </svg>
  ),
  split: (
    <svg viewBox="0 0 36 20" className="w-9 h-5">
      {/* Input word with H/L bytes */}
      <rect x="1" y="5" width="10" height="10" rx="1" className="fill-gray-600/40" stroke="#6B7280" strokeWidth="0.5" />
      <rect x="1" y="5" width="5" height="10" rx="1" className="fill-retro-pink/70" />
      <text x="3.5" y="12" fontSize="5" className="fill-white font-medium" textAnchor="middle">
        H
      </text>
      <rect x="6" y="5" width="5" height="10" rx="1" className="fill-retro-cyan/70" />
      <text x="8.5" y="12" fontSize="5" className="fill-white font-medium" textAnchor="middle">
        L
      </text>
      {/* Arrow splitting */}
      <path d="M12 10 L15 10" stroke="#9CA3AF" strokeWidth="1" />
      <path d="M15 10 L18 5" stroke="#9CA3AF" strokeWidth="1" />
      <path d="M15 10 L18 15" stroke="#9CA3AF" strokeWidth="1" />
      {/* Split output sections */}
      <rect x="19" y="1" width="7" height="8" rx="1" className="fill-retro-pink/70" />
      <text x="22.5" y="6.5" fontSize="5" className="fill-white font-medium" textAnchor="middle">
        H
      </text>
      <rect x="19" y="11" width="7" height="8" rx="1" className="fill-retro-cyan/70" />
      <text x="22.5" y="16.5" fontSize="5" className="fill-white font-medium" textAnchor="middle">
        L
      </text>
      {/* Multiple H's and L's */}
      <rect x="27" y="1" width="7" height="8" rx="1" className="fill-retro-pink/50" />
      <text x="30.5" y="6.5" fontSize="5" className="fill-white/70 font-medium" textAnchor="middle">
        H
      </text>
      <rect x="27" y="11" width="7" height="8" rx="1" className="fill-retro-cyan/50" />
      <text x="30.5" y="16.5" fontSize="5" className="fill-white/70 font-medium" textAnchor="middle">
        L
      </text>
    </svg>
  ),
};
