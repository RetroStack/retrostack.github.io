"use client";

import { useState, useCallback, useRef, useId, type ReactNode, useEffect } from "react";
import { ChevronUpIcon } from "@/core/components/icons/NavigationIcons";

export interface PullUpDrawerProps {
  /** Content to show in the drawer */
  children: ReactNode;
  /** Label for the collapsed state */
  label?: string;
  /** Label color accent */
  labelColor?: "default" | "amber" | "cyan" | "pink";
  /** Maximum height when expanded (default: 70vh) */
  maxHeight?: string;
  /** Whether drawer is visible at all */
  visible?: boolean;
}

/**
 * A pull-up drawer for mobile that shows content from the bottom of the screen.
 * Tap the handle to toggle, or drag to expand/collapse.
 */
const LABEL_COLOR_CLASSES = {
  default: "text-gray-400",
  amber: "text-retro-amber",
  cyan: "text-retro-cyan",
  pink: "text-retro-pink",
} as const;

export function PullUpDrawer({
  children,
  label = "Preview",
  labelColor = "default",
  maxHeight = "70vh",
  visible = true,
}: PullUpDrawerProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState(0);
  const startY = useRef(0);
  const drawerRef = useRef<HTMLDivElement>(null);
  const handleRef = useRef<HTMLButtonElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const contentId = useId();

  // The focus goes into the content when the drawer opens: until then it was below the screen.
  useEffect(() => {
    if (isExpanded) contentRef.current?.focus();
  }, [isExpanded]);

  const handleToggle = useCallback(() => {
    if (!isDragging) {
      setIsExpanded((prev) => !prev);
    }
  }, [isDragging]);

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    startY.current = e.touches[0].clientY;
    setIsDragging(true);
  }, []);

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    if (!isDragging) return;
    const currentY = e.touches[0].clientY;
    const diff = startY.current - currentY;
    setDragOffset(diff);
  }, [isDragging]);

  const handleTouchEnd = useCallback(() => {
    if (Math.abs(dragOffset) > 50) {
      // Significant drag - toggle based on direction
      setIsExpanded(dragOffset > 0);
    }
    setIsDragging(false);
    setDragOffset(0);
  }, [dragOffset]);

  if (!visible) return null;

  return (
    <div
      ref={drawerRef}
      className={`
        fixed bottom-0 left-0 right-0 z-40
        bg-retro-navy border-t border-retro-grid/50 rounded-t-2xl
        shadow-[0_-4px_20px_rgba(0,0,0,0.5)]
        transition-transform duration-300 ease-out
        lg:hidden
      `}
      style={{
        transform: isExpanded
          ? `translateY(0)`
          : `translateY(calc(100% - 48px))`,
        maxHeight,
      }}
      // Escape collapses it from the handle and from anything inside it, and the focus goes back to the handle.
      onKeyDown={(e) => {
        if (e.key === "Escape" && isExpanded) {
          e.preventDefault();
          setIsExpanded(false);
          handleRef.current?.focus();
        }
      }}
    >
      {/* Handle bar - a real button: below the desktop breakpoint this is the
          only way to reach the drawer's content, so it must open from the
          keyboard too. */}
      <button
        ref={handleRef}
        type="button"
        className="w-full flex flex-col items-center py-3 cursor-pointer touch-none focus:outline-none focus-visible:ring-2 focus-visible:ring-retro-cyan rounded-t-2xl"
        aria-expanded={isExpanded}
        aria-controls={contentId}
        onClick={handleToggle}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        <div className="w-10 h-1 bg-gray-600 rounded-full mb-2" />
        <div className={`flex items-center gap-2 text-xs font-medium ${LABEL_COLOR_CLASSES[labelColor]}`}>
          <span>{label}</span>
          <ChevronUpIcon className={`w-3 h-3 transition-transform ${isExpanded ? "rotate-180" : ""}`} />
        </div>
      </button>

      {/* Content. Collapsed, it is slid below the screen and still there: out of the keyboard's and a screen reader's reach until it is open. */}
      <div
        ref={contentRef}
        id={contentId}
        tabIndex={-1}
        inert={!isExpanded}
        aria-hidden={!isExpanded || undefined}
        className="overflow-y-auto px-4 pb-6 focus:outline-none"
        style={{ maxHeight: `calc(${maxHeight} - 60px)` }}
      >
        {children}
      </div>
    </div>
  );
}
