/**
 * Modal Dialog Components
 *
 * Reusable modal system with backdrop, keyboard handling, and sizing options.
 * Provides compositional sub-components for flexible layouts:
 * - Modal: Main wrapper with backdrop and keyboard handling
 * - ModalHeader: Title area with optional close button
 * - ModalContent: Main content area (optionally scrollable)
 * - ModalFooter: Custom footer content
 * - ModalActions: Standard Cancel/Confirm button pattern
 *
 * Supports Escape to close and optional Enter to confirm.
 *
 * @module components/ui/Modal
 */
"use client";

import { type ReactNode, type KeyboardEvent, type RefObject } from "react";
import { useFocusTrap } from "@/core/hooks/useFocusTrap";
import { useLatest } from "@/core/hooks/useLatest";
import { isImeComposing } from "@/core/lib/utils/composition";
import { CloseIcon } from "@/core/components/icons/ActionIcons";

// ============================================================================
// Types
// ============================================================================

export type ModalSize = "xs" | "sm" | "md" | "lg" | "xl" | "2xl" | "3xl" | "4xl";
export type ModalMaxHeight = "70vh" | "80vh" | "90vh" | "auto";
/** Which overlays the modal covers: the page's own content, or every overlay a page can open (tours, tool modals) too. */
export type ModalLayer = "page" | "above-overlays";

export interface ModalProps {
  /** Whether the modal is open */
  isOpen: boolean;
  /** Callback when modal should close */
  onClose: () => void;
  /** Modal size (max-width). Defaults to "md" */
  size?: ModalSize;
  /** Maximum height constraint. Defaults to "auto" */
  maxHeight?: ModalMaxHeight;
  /** Optional callback for Enter key (when confirmOnEnter is true) */
  onConfirm?: () => void;
  /** Whether Enter key triggers onConfirm. Defaults to false */
  confirmOnEnter?: boolean;
  /**
   * Whether the confirmation is unavailable just now, as its button being
   * disabled says. Enter then does nothing, where it used to confirm anyway.
   */
  confirmDisabled?: boolean;
  /** Modal content */
  children: ReactNode;
  /** Additional CSS classes for the modal container */
  className?: string;
  /** ARIA label for the modal */
  ariaLabel?: string;
  /** Id of the element that titles the modal (preferred over ariaLabel) */
  ariaLabelledBy?: string;
  /** Id of the element that says what the modal is asking or telling */
  ariaDescribedBy?: string;
  /**
   * What the modal is to assistive technology. Defaults to "dialog".
   * "alertdialog" is for one that interrupts with a question to be answered,
   * as a confirmation does.
   */
  role?: "dialog" | "alertdialog";
  /**
   * Keep the Escape that closes the modal from whatever it is open over.
   *
   * For a modal asked from inside another dialog or over a page that takes
   * Escape itself, which would otherwise close or stop on the same key
   * press. Not for a modal whose own content listens on the document for
   * Escape, as a drag in progress does: that content would never hear it.
   */
  ownsEscape?: boolean;
  /**
   * Element to focus on open, instead of the first focusable one.
   *
   * For a dialog built around a field - a Save dialog's file name - where
   * focusing whatever happens to come first in the DOM loses the first
   * characters the user types.
   */
  initialFocusRef?: RefObject<HTMLElement | null>;
  /**
   * Which overlays the modal covers. Defaults to "page".
   *
   * "above-overlays" is for a question the page did not ask, which must not
   * open hidden under whatever overlay the page has up.
   */
  layer?: ModalLayer;
}

export interface ModalHeaderProps {
  /** Header content (typically title text or elements) */
  children: ReactNode;
  /** Callback when close button is clicked */
  onClose?: () => void;
  /** Whether to show the close button. Defaults to false */
  showCloseButton?: boolean;
  /** Additional CSS classes */
  className?: string;
}

export interface ModalContentProps {
  /** Content children */
  children: ReactNode;
  /** Additional CSS classes */
  className?: string;
  /** Whether content area should be scrollable. Defaults to false */
  scrollable?: boolean;
}

export interface ModalFooterProps {
  /** Footer content */
  children: ReactNode;
  /** Additional CSS classes */
  className?: string;
}

export type ModalActionVariant = "cyan" | "pink" | "danger";

export interface ModalActionsProps {
  /** Callback when cancel button is clicked */
  onCancel: () => void;
  /** Callback when confirm button is clicked */
  onConfirm: () => void;
  /** Cancel button label. Defaults to "Cancel" */
  cancelLabel?: string;
  /** Confirm button label. Defaults to "Apply" */
  confirmLabel?: string;
  /** Whether confirm button is disabled. Defaults to false */
  confirmDisabled?: boolean;
  /** Color variant for confirm button. Defaults to "cyan" */
  confirmVariant?: ModalActionVariant;
  /** Whether action is in progress (shows loading state). Defaults to false */
  isLoading?: boolean;
  /** Additional CSS classes */
  className?: string;
}

// ============================================================================
// Size and style mappings
// ============================================================================

const sizeClasses: Record<ModalSize, string> = {
  xs: "max-w-xs",
  sm: "max-w-sm",
  md: "max-w-md",
  lg: "max-w-lg",
  xl: "max-w-xl",
  "2xl": "max-w-2xl",
  "3xl": "max-w-3xl",
  "4xl": "max-w-4xl",
};

// Above the onboarding tour (z-[100]) and the IDE's modals (z-[1000]); below tooltips (z-[9999]).
export const MODAL_LAYER_CLASSES: Record<ModalLayer, string> = {
  page: "z-50",
  "above-overlays": "z-[2000]",
};

const maxHeightClasses: Record<ModalMaxHeight, string> = {
  "70vh": "max-h-[70vh]",
  "80vh": "max-h-[80vh]",
  "90vh": "max-h-[90vh]",
  auto: "",
};

const confirmVariantClasses: Record<ModalActionVariant, string> = {
  cyan: "btn-neon-cyan",
  pink: "btn-neon-pink",
  danger: "bg-status-error/15 border border-status-error text-status-error hover:bg-status-error/25",
};

// ============================================================================
// Modal Component
// ============================================================================

/** What has a use of its own for Enter: there the key is not a confirmation. */
export const KEEPS_ENTER = 'button, a[href], textarea, select, [role="button"], [role="combobox"], [role="listbox"], [role="option"], [role="menuitem"]';

/**
 * Reusable modal wrapper component.
 * Handles backdrop, positioning, keyboard events (Escape/Enter), and sizing.
 *
 * @example
 * ```tsx
 * <Modal isOpen={isOpen} onClose={onClose} size="sm">
 *   <ModalContent>
 *     <h2 className="text-lg font-medium text-white mb-4">Title</h2>
 *     {/* Form content *\/}
 *   </ModalContent>
 *   <ModalActions onCancel={onClose} onConfirm={handleSubmit} />
 * </Modal>
 * ```
 */
export function Modal({
  isOpen,
  onClose,
  size = "md",
  maxHeight = "auto",
  onConfirm,
  confirmOnEnter = false,
  confirmDisabled = false,
  children,
  className = "",
  ariaLabel,
  ariaLabelledBy,
  ariaDescribedBy,
  role = "dialog",
  ownsEscape = false,
  initialFocusRef,
  layer = "page",
}: ModalProps) {
  // Focus trap: keeps Tab navigation within the modal
  const focusTrapRef = useFocusTrap<HTMLDivElement>({
    isActive: isOpen,
    restoreFocus: true,
    autoFocus: true,
    initialFocusRef,
  });

  /*
   * The confirmation as it is when Enter arrives. A field inside may have
   * written its value on that same key, and the dialog has rendered since:
   * the handler React is running is the one from before, and would confirm
   * the old value, or refuse because nothing had changed yet.
   */
  const confirmation = useLatest({ onConfirm, confirmDisabled });

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const { onConfirm, confirmDisabled } = confirmation.current;
    if (e.key === "Escape") {
      if (ownsEscape) e.stopPropagation();
      onClose();
    } else if (e.key === "Enter" && confirmOnEnter && onConfirm && !confirmDisabled) {
      /*
       * Enter confirms from a field, not from whatever has the focus. On a
       * button it is that button's own key: on Cancel it used to confirm
       * and then cancel, and on the confirm button it confirmed twice. In a
       * text area it starts a line, on a link it follows it, and in a list
       * or a menu it chooses. And it is not ours while text is being
       * composed, or once what had the focus has dealt with it.
       */
      if (e.defaultPrevented || isImeComposing(e)) return;
      if ((e.target as Element).closest?.(KEEPS_ENTER)) return;
      onConfirm();
    }
  };

  if (!isOpen) return null;

  const sizeClass = sizeClasses[size];
  const maxHeightClass = maxHeightClasses[maxHeight];

  return (
    <div
      className={`fixed inset-0 ${MODAL_LAYER_CLASSES[layer]} flex items-center justify-center p-4`}
      onKeyDown={handleKeyDown}
      role={role}
      aria-modal="true"
      aria-label={ariaLabelledBy ? undefined : ariaLabel}
      aria-labelledby={ariaLabelledBy}
      aria-describedby={ariaDescribedBy}
    >
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />

      {/*
        Modal container with focus trap. Focusable by a click, not by Tab: a
        click on its text would otherwise leave the focus on the page behind,
        where Escape and the other keys no longer reach the modal.
      */}
      <div
        ref={focusTrapRef}
        tabIndex={-1}
        className={`
          relative w-full ${sizeClass} ${maxHeightClass} outline-none
          bg-retro-navy border border-retro-grid/50 rounded-lg shadow-xl
          ${maxHeight !== "auto" ? "flex flex-col" : ""}
          ${className}
        `}
      >
        {children}
      </div>
    </div>
  );
}

// ============================================================================
// ModalHeader Component
// ============================================================================

/**
 * Optional header component for modals with title and optional close button.
 * Use when you need a header with close button or bordered title area.
 *
 * For simple modals, you can just add an h2 in ModalContent instead.
 */
export function ModalHeader({ children, onClose, showCloseButton = false, className = "" }: ModalHeaderProps) {
  return (
    <div className={`flex items-center justify-between p-4 border-b border-retro-grid/30 ${className}`}>
      <div className="flex-1">{children}</div>
      {showCloseButton && onClose && (
        <button
          type="button"
          onClick={onClose}
          className="p-1 text-gray-400 hover:text-white transition-colors flex-shrink-0 ml-2"
          aria-label="Close"
        >
          <CloseIcon className="w-5 h-5" />
        </button>
      )}
    </div>
  );
}

// ============================================================================
// ModalContent Component
// ============================================================================

/**
 * Content area for modal body.
 * Provides consistent padding and optional scrollable behavior.
 */
export function ModalContent({ children, className = "", scrollable = false }: ModalContentProps) {
  return (
    <div className={`p-6 ${scrollable ? "overflow-y-auto overflow-x-hidden flex-1" : ""} ${className}`}>{children}</div>
  );
}

// ============================================================================
// ModalFooter Component
// ============================================================================

/**
 * Footer area for modals.
 * Use for custom footer content or wrap ModalActions for more control.
 */
export function ModalFooter({ children, className = "" }: ModalFooterProps) {
  return <div className={`p-4 border-t border-retro-grid/30 ${className}`}>{children}</div>;
}

// ============================================================================
// ModalActions Component
// ============================================================================

/**
 * Standard action buttons for modals (Cancel + Confirm pattern).
 * Uses text button for cancel and glow button for confirm.
 */
export function ModalActions({
  onCancel,
  onConfirm,
  cancelLabel = "Cancel",
  confirmLabel = "Apply",
  confirmDisabled = false,
  confirmVariant = "cyan",
  isLoading = false,
  className = "",
}: ModalActionsProps) {
  const variantClass = confirmVariantClasses[confirmVariant];

  return (
    <div className={`flex justify-end gap-4 p-4 border-t border-retro-grid/30 ${className}`}>
      {/* Typed, so that inside a form neither is the button Enter "clicks". */}
      <button type="button" onClick={onCancel} className="px-4 py-2 text-sm text-gray-400 hover:text-white transition-colors">
        {cancelLabel}
      </button>
      <button
        type="button"
        onClick={onConfirm}
        disabled={confirmDisabled || isLoading}
        className={`px-6 py-2 text-sm rounded transition-colors disabled:opacity-50 disabled:cursor-not-allowed btn-neon ${variantClass}`}
      >
        {isLoading ? "..." : confirmLabel}
      </button>
    </div>
  );
}
