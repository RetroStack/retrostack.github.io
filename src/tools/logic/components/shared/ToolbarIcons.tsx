"use client";

/**
 * Toolbar Icons
 *
 * All SVG icon components used across toolbars.
 * Organized by category for easy discovery.
 */

// ============================================================================
// Mouse Mode Icons
// ============================================================================

export const PointerIcon = () => (
  <svg width="16" height="16" viewBox="0 0 14 14" fill="none">
    <path
      d="M2 1L2 11L5 8L7.5 13L9 12.5L6.5 7.5L10 7L2 1Z"
      fill="currentColor"
      stroke="currentColor"
      strokeWidth="0.5"
      strokeLinejoin="round"
    />
  </svg>
);

export const HandIcon = () => (
  <svg width="16" height="16" viewBox="0 0 14 14" fill="none">
    <path
      d="M7 1V8M7 1C7 1 6 1 6 2V6M7 1C7 1 8 1 8 2V6M6 6V3C6 3 5 3 5 4V7M8 6V4C8 4 9 4 9 5V7M5 7V10C5 12 7 13 9 13C11 13 12 11 12 9V6C12 5 11 5 11 5V8M3 10V8C3 7 4 7 4 7V10C4 11 5 11 5 10"
      stroke="currentColor"
      strokeWidth="1.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

// ============================================================================
// Bezier Editing Icons
// ============================================================================

/** Normal pointer icon for bezier editing - standard mouse cursor */
export const BezierNormalPointerIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
    <path
      d="M4 2L4 14L7.5 10.5L10.5 16L12.5 15L9.5 9L14 8.5L4 2Z"
      fill="currentColor"
      stroke="currentColor"
      strokeWidth="0.5"
      strokeLinejoin="round"
    />
  </svg>
);

/** Add pointer icon for bezier editing - pointer with + sign */
export const BezierAddPointerIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
    <path
      d="M3 2L3 12L5.5 9.5L8 14L9.5 13.5L7 8.5L10.5 8L3 2Z"
      fill="currentColor"
      stroke="currentColor"
      strokeWidth="0.5"
      strokeLinejoin="round"
    />
    <circle cx="13.5" cy="13.5" r="3.5" fill="var(--surface-secondary)" stroke="currentColor" strokeWidth="1.2" />
    <path d="M13.5 11.5V15.5M11.5 13.5H15.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

/** Remove pointer icon for bezier editing - pointer with - sign */
export const BezierRemovePointerIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
    <path
      d="M3 2L3 12L5.5 9.5L8 14L9.5 13.5L7 8.5L10.5 8L3 2Z"
      fill="currentColor"
      stroke="currentColor"
      strokeWidth="0.5"
      strokeLinejoin="round"
    />
    <circle cx="13.5" cy="13.5" r="3.5" fill="var(--surface-secondary)" stroke="currentColor" strokeWidth="1.2" />
    <path d="M11.5 13.5H15.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

// ============================================================================
// Action Icons
// ============================================================================

export const AddIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
    <path d="M9 3V15M3 9H15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

export const QuickAddIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
    <path d="M9 4V14M4 9H14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M14 5C15 6.5 15 8 14.5 9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M14.5 9L16 8M14.5 9L15.5 10.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const DuplicateIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
    <rect x="6" y="6" width="9" height="9" rx="1" stroke="currentColor" strokeWidth="1.5" />
    <path d="M12 3H4C3.44772 3 3 3.44772 3 4V12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

export const DeleteIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
    <path d="M3 5H15M7 5V3H11V5M6 5V15H12V5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const MultiSelectIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
    <rect x="2" y="2" width="8" height="8" rx="1" stroke="currentColor" strokeWidth="1.5" />
    <path d="M4 6L5.5 7.5L8 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    <rect x="8" y="8" width="8" height="8" rx="1" stroke="currentColor" strokeWidth="1.5" />
    <path d="M10 12L11.5 13.5L14 10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

// ============================================================================
// Decoration Tool Icons
// ============================================================================

export const LineIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
    <line x1="3" y1="15" x2="15" y2="3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

export const RectangleIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
    <rect x="2" y="4" width="14" height="10" rx="1" stroke="currentColor" strokeWidth="1.5" fill="none" />
  </svg>
);

export const CircleIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
    <circle cx="9" cy="9" r="6.5" stroke="currentColor" strokeWidth="1.5" fill="none" />
  </svg>
);

export const EllipseIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
    <ellipse cx="9" cy="9" rx="7" ry="5" stroke="currentColor" strokeWidth="1.5" fill="none" />
  </svg>
);

export const TextIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
    <text x="5" y="14" fontSize="14" fontWeight="bold" fill="currentColor" fontFamily="sans-serif">T</text>
  </svg>
);

export const BezierIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
    <path
      d="M2 15 C 6 2, 12 2, 16 15"
      stroke="currentColor"
      strokeWidth="1.5"
      fill="none"
      strokeLinecap="round"
    />
    <circle cx="2" cy="15" r="2" fill="currentColor" />
    <circle cx="16" cy="15" r="2" fill="currentColor" />
    <circle cx="6" cy="4" r="1.5" stroke="currentColor" strokeWidth="1" fill="none" />
    <circle cx="12" cy="4" r="1.5" stroke="currentColor" strokeWidth="1" fill="none" />
    <line x1="2" y1="15" x2="6" y2="4" stroke="currentColor" strokeWidth="0.75" strokeDasharray="2,2" />
    <line x1="16" y1="15" x2="12" y2="4" stroke="currentColor" strokeWidth="0.75" strokeDasharray="2,2" />
  </svg>
);

export const ImageIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
    <rect x="2" y="3" width="14" height="12" rx="1" stroke="currentColor" strokeWidth="1.5" fill="none" />
    <path d="M2 12 L6 8 L9 11 L12 7 L16 12" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinejoin="round" />
    <circle cx="13" cy="6" r="1.5" fill="currentColor" />
  </svg>
);

// ============================================================================
// Lock/Unlock Icons
// ============================================================================

export const LockIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
    <rect x="4" y="8" width="10" height="8" rx="1" stroke="currentColor" strokeWidth="1.5" />
    <path d="M6 8V5C6 3.34315 7.34315 2 9 2C10.6569 2 12 3.34315 12 5V8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    <circle cx="9" cy="12" r="1.5" fill="currentColor" />
  </svg>
);

export const UnlockIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
    <rect x="4" y="8" width="10" height="8" rx="1" stroke="currentColor" strokeWidth="1.5" />
    <path d="M6 8V5C6 3.34315 7.34315 2 9 2C10.1046 2 11.0818 2.5818 11.6 3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    <circle cx="9" cy="12" r="1.5" fill="currentColor" />
  </svg>
);

// ============================================================================
// Layer Order Icons
// ============================================================================

export const ToFrontIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
    <rect x="5" y="3" width="8" height="6" rx="1" stroke="currentColor" strokeWidth="1.5" fill="currentColor" fillOpacity="0.3" />
    <rect x="5" y="9" width="8" height="6" rx="1" stroke="currentColor" strokeWidth="1.5" strokeOpacity="0.5" />
    <path d="M9 16V11M9 11L7 13M9 11L11 13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const ToBackIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
    <rect x="5" y="3" width="8" height="6" rx="1" stroke="currentColor" strokeWidth="1.5" strokeOpacity="0.5" />
    <rect x="5" y="9" width="8" height="6" rx="1" stroke="currentColor" strokeWidth="1.5" fill="currentColor" fillOpacity="0.3" />
    <path d="M9 2V7M9 7L7 5M9 7L11 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const ForwardIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
    <rect x="3" y="5" width="7" height="5" rx="1" stroke="currentColor" strokeWidth="1.5" strokeOpacity="0.5" />
    <rect x="8" y="8" width="7" height="5" rx="1" stroke="currentColor" strokeWidth="1.5" fill="currentColor" fillOpacity="0.3" />
    <path d="M13 4V2M13 2L11.5 3.5M13 2L14.5 3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const BackwardIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
    <rect x="8" y="5" width="7" height="5" rx="1" stroke="currentColor" strokeWidth="1.5" strokeOpacity="0.5" />
    <rect x="3" y="8" width="7" height="5" rx="1" stroke="currentColor" strokeWidth="1.5" fill="currentColor" fillOpacity="0.3" />
    <path d="M5 14V16M5 16L3.5 14.5M5 16L6.5 14.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

// ============================================================================
// File Operation Icons
// ============================================================================

export const NewFileIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
    <path d="M4 2H11L14 5V16H4V2Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
    <path d="M11 2V5H14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M9 8V13M6.5 10.5H11.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

export const LoadFileIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
    <path d="M2 5H7L8.5 3H16V15H2V5Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
    <path d="M9 7V12M9 12L7 10M9 12L11 10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const SaveFileIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
    <path d="M3 2H13L15 4V15C15 15.5523 14.5523 16 14 16H4C3.44772 16 3 15.5523 3 15V2Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
    <path d="M6 2V6H12V2" stroke="currentColor" strokeWidth="1.5" />
    <path d="M6 16V11H12V16" stroke="currentColor" strokeWidth="1.5" />
  </svg>
);

/** Save with runtime state: the save icon with a clock badge. */
export const SaveSnapshotIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
    <path d="M3 2H13L15 4V15C15 15.5523 14.5523 16 14 16H4C3.44772 16 3 15.5523 3 15V2Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
    <path d="M6 2V6H12V2" stroke="currentColor" strokeWidth="1.5" />
    <circle cx="12.5" cy="12.5" r="4" fill="var(--surface-secondary)" stroke="currentColor" strokeWidth="1.5" />
    <path d="M12.5 10.5V12.5L14 13.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
  </svg>
);

// ============================================================================
// Alignment Icons
// ============================================================================

export const AlignLeftIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
    <path d="M3 2V16" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    <rect x="5" y="4" width="10" height="3" rx="0.5" fill="currentColor" />
    <rect x="5" y="11" width="6" height="3" rx="0.5" fill="currentColor" />
  </svg>
);

export const AlignCenterHIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
    <path d="M9 2V16" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    <rect x="4" y="4" width="10" height="3" rx="0.5" fill="currentColor" />
    <rect x="6" y="11" width="6" height="3" rx="0.5" fill="currentColor" />
  </svg>
);

export const AlignRightIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
    <path d="M15 2V16" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    <rect x="3" y="4" width="10" height="3" rx="0.5" fill="currentColor" />
    <rect x="7" y="11" width="6" height="3" rx="0.5" fill="currentColor" />
  </svg>
);

export const AlignTopIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
    <path d="M2 3H16" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    <rect x="4" y="5" width="3" height="10" rx="0.5" fill="currentColor" />
    <rect x="11" y="5" width="3" height="6" rx="0.5" fill="currentColor" />
  </svg>
);

export const AlignMiddleVIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
    <path d="M2 9H16" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    <rect x="4" y="4" width="3" height="10" rx="0.5" fill="currentColor" />
    <rect x="11" y="6" width="3" height="6" rx="0.5" fill="currentColor" />
  </svg>
);

export const AlignBottomIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
    <path d="M2 15H16" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    <rect x="4" y="3" width="3" height="10" rx="0.5" fill="currentColor" />
    <rect x="11" y="7" width="3" height="6" rx="0.5" fill="currentColor" />
  </svg>
);

// ============================================================================
// Distribution Icons
// ============================================================================

export const DistributeHorizontalIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
    <rect x="2" y="5" width="3" height="8" rx="0.5" fill="currentColor" />
    <rect x="7.5" y="5" width="3" height="8" rx="0.5" fill="currentColor" />
    <rect x="13" y="5" width="3" height="8" rx="0.5" fill="currentColor" />
    <path d="M3.5 2V4M9 2V4M14.5 2V4" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
    <path d="M3.5 14V16M9 14V16M14.5 14V16" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
  </svg>
);

export const DistributeVerticalIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
    <rect x="5" y="2" width="8" height="3" rx="0.5" fill="currentColor" />
    <rect x="5" y="7.5" width="8" height="3" rx="0.5" fill="currentColor" />
    <rect x="5" y="13" width="8" height="3" rx="0.5" fill="currentColor" />
    <path d="M2 3.5H4M2 9H4M2 14.5H4" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
    <path d="M14 3.5H16M14 9H16M14 14.5H16" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
  </svg>
);

// ============================================================================
// Export Icons
// ============================================================================

export const ExportIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
    <path d="M9 2V11M9 11L6 8M9 11L12 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M2 14H16" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M2 14V15C2 15.5523 2.44772 16 3 16H15C15.5523 16 16 15.5523 16 15V14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const ExportPNGIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
    <rect x="2" y="3" width="14" height="12" rx="1" stroke="currentColor" strokeWidth="1.5" />
    <path d="M2 12L6 8L9 11L12 7L16 12" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
    <circle cx="13" cy="6" r="1.5" fill="currentColor" />
  </svg>
);

export const ExportSVGIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
    <rect x="2" y="2" width="14" height="14" rx="1" stroke="currentColor" strokeWidth="1.5" />
    <path d="M5 11L7 7L9 11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M9 11L11 7L13 11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const ExportPDFIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
    <path d="M4 2H11L14 5V16H4V2Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
    <path d="M11 2V5H14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    <text x="6" y="13" fontSize="6" fontWeight="bold" fill="currentColor" fontFamily="sans-serif">PDF</text>
  </svg>
);

// ============================================================================
// Group/Rotation Icons
// ============================================================================

export const GroupIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
    <rect x="2" y="2" width="6" height="6" rx="1" stroke="currentColor" strokeWidth="1.5" />
    <rect x="10" y="2" width="6" height="6" rx="1" stroke="currentColor" strokeWidth="1.5" />
    <rect x="2" y="10" width="6" height="6" rx="1" stroke="currentColor" strokeWidth="1.5" />
    <rect x="10" y="10" width="6" height="6" rx="1" stroke="currentColor" strokeWidth="1.5" />
    <rect x="6" y="6" width="6" height="6" rx="1" stroke="currentColor" strokeWidth="1.5" strokeDasharray="2 1" fill="var(--surface-secondary)" />
  </svg>
);

export const UngroupIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
    <rect x="2" y="2" width="5" height="5" rx="1" stroke="currentColor" strokeWidth="1.5" />
    <rect x="11" y="2" width="5" height="5" rx="1" stroke="currentColor" strokeWidth="1.5" />
    <rect x="2" y="11" width="5" height="5" rx="1" stroke="currentColor" strokeWidth="1.5" />
    <rect x="11" y="11" width="5" height="5" rx="1" stroke="currentColor" strokeWidth="1.5" />
    <path d="M8 4.5H10M8 13.5H10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M4.5 8V10M13.5 8V10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

export const RotateLeftIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
    <path d="M4 9C4 6.23858 6.23858 4 9 4C11.7614 4 14 6.23858 14 9C14 11.7614 11.7614 14 9 14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M4 5V9H8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const RotateRightIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
    <path d="M14 9C14 6.23858 11.7614 4 9 4C6.23858 4 4 6.23858 4 9C4 11.7614 6.23858 14 9 14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M14 5V9H10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

// ============================================================================
// Flip Icons
// ============================================================================

export const FlipHorizontalIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
    <path d="M9 2V16" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeDasharray="2 2" />
    <path d="M5 5L3 9L5 13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    <path d="M13 5L15 9L13 13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    <path d="M3 9H6M12 9H15" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

export const FlipVerticalIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
    <path d="M2 9H16" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeDasharray="2 2" />
    <path d="M5 5L9 3L13 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    <path d="M5 13L9 15L13 13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    <path d="M9 3V6M9 12V15" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

// ============================================================================
// Expandable Button Group Icons (summary icons for collapsed state)
// ============================================================================

export const LayerOrderIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
    <rect x="3" y="3" width="8" height="5" rx="1" stroke="currentColor" strokeWidth="1.5" fill="currentColor" fillOpacity="0.2" />
    <rect x="5" y="6" width="8" height="5" rx="1" stroke="currentColor" strokeWidth="1.5" fill="currentColor" fillOpacity="0.3" />
    <rect x="7" y="9" width="8" height="5" rx="1" stroke="currentColor" strokeWidth="1.5" fill="currentColor" fillOpacity="0.4" />
  </svg>
);

export const AlignIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
    <path d="M3 3V15" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    <rect x="5" y="5" width="9" height="3" rx="0.5" fill="currentColor" />
    <rect x="5" y="10" width="5" height="3" rx="0.5" fill="currentColor" />
  </svg>
);

export const DistributeIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
    <rect x="2" y="6" width="3" height="6" rx="0.5" fill="currentColor" />
    <rect x="7.5" y="6" width="3" height="6" rx="0.5" fill="currentColor" />
    <rect x="13" y="6" width="3" height="6" rx="0.5" fill="currentColor" />
    <path d="M3.5 3V5M9 3V5M14.5 3V5" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
    <path d="M3.5 13V15M9 13V15M14.5 13V15" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
  </svg>
);

export const TransformIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
    <rect x="4" y="4" width="10" height="10" rx="1" stroke="currentColor" strokeWidth="1.5" fill="none" />
    <path d="M9 2V4M9 14V16M2 9H4M14 9H16" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    <circle cx="4" cy="4" r="1.5" fill="currentColor" />
    <circle cx="14" cy="4" r="1.5" fill="currentColor" />
    <circle cx="4" cy="14" r="1.5" fill="currentColor" />
    <circle cx="14" cy="14" r="1.5" fill="currentColor" />
  </svg>
);

export const FlipIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
    <path d="M9 2V16" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeDasharray="2 2" />
    <polygon points="3,5 7,9 3,13" fill="currentColor" fillOpacity="0.5" stroke="currentColor" strokeWidth="1" />
    <polygon points="15,5 11,9 15,13" fill="currentColor" fillOpacity="0.5" stroke="currentColor" strokeWidth="1" />
  </svg>
);
