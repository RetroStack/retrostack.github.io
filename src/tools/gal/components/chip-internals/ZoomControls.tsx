'use client';

/**
 * Zoom Controls Component
 * =======================
 *
 * Provides zoom in/out, reset, and fit-to-view buttons.
 */

interface ZoomControlsProps {
  scale: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onReset: () => void;
  onFitToView: () => void;
}

export function ZoomControls({
  scale,
  onZoomIn,
  onZoomOut,
  onReset,
  onFitToView,
}: ZoomControlsProps) {
  const percentage = Math.round(scale * 100);

  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-text-muted min-w-[3rem] text-right">
        {percentage}%
      </span>

      <div className="flex items-center bg-retro-grid/30 rounded-md">
        <button
          onClick={onZoomOut}
          className="px-2 py-1 text-text-secondary hover:bg-retro-grid/50 hover:text-white rounded-l-md transition-colors"
          title="Zoom out"
        >
          <svg
            className="w-4 h-4"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M20 12H4"
            />
          </svg>
        </button>

        <button
          onClick={onZoomIn}
          className="px-2 py-1 text-text-secondary hover:bg-retro-grid/50 hover:text-white transition-colors"
          title="Zoom in"
        >
          <svg
            className="w-4 h-4"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 4v16m8-8H4"
            />
          </svg>
        </button>

        <button
          onClick={onReset}
          className="px-2 py-1 text-text-secondary hover:bg-retro-grid/50 hover:text-white transition-colors border-l border-retro-grid/50"
          title="Reset zoom"
        >
          <svg
            className="w-4 h-4"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
            />
          </svg>
        </button>

        <button
          onClick={onFitToView}
          className="px-2 py-1 text-text-secondary hover:bg-retro-grid/50 hover:text-white rounded-r-md transition-colors border-l border-retro-grid/50"
          title="Fit to view"
        >
          <svg
            className="w-4 h-4"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5v-4m0 4h-4m4 0l-5-5"
            />
          </svg>
        </button>
      </div>
    </div>
  );
}

export default ZoomControls;
