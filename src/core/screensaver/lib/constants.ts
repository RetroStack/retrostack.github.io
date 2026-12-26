/**
 * Screensaver tuning constants.
 *
 * Everything the simulation, the renderer and the idle detector need to
 * agree on lives here, so a change to the tick rate cannot silently disagree
 * with the frame cap.
 *
 * @module core/screensaver/lib/constants
 */

// =============================================================================
// Idle detection
// =============================================================================

/** How long the page must go untouched before the screensaver arms. */
export const IDLE_TIMEOUT_MS = 5 * 60 * 1000;

/**
 * How often the idle poll checks the activity timestamp.
 *
 * Activity handlers write a timestamp and nothing else; a single interval
 * decides whether enough time has passed. Re-arming a `setTimeout` from the
 * handler instead would mean a `clearTimeout`/`setTimeout` pair per
 * `pointermove` - up to a thousand a second on a high-refresh trackpad, on
 * every page of the site, for a feature most visits never see.
 *
 * The cost is that the trigger is accurate to within one poll, which for a
 * five-minute timer is not worth a syscall storm to fix.
 */
export const IDLE_POLL_MS = 15 * 1000;

// =============================================================================
// Simulation
// =============================================================================

/** One simulation step. 25 steps a second. */
export const TICK_MS = 40;

/**
 * The most ticks one animation frame may run.
 *
 * A backgrounded tab gets `requestAnimationFrame` at about 1 Hz or not at
 * all, so the first frame after returning can carry a delta of a minute or
 * more. Without a clamp that frame would run thousands of ticks in one
 * synchronous block and schedule thousands of audio events at once, which
 * locks the tab. The surplus is discarded rather than queued: the point is
 * to look like a defragmenter, not to catch up on lost work.
 */
export const MAX_TICKS_PER_FRAME = 6;

/** Clusters the scan walks past per tick when nothing needs moving. */
export const SCAN_CLUSTERS_PER_TICK = 8;

/** Fraction of the disk the head crosses per tick, so a full stroke is ~1s. */
export const SEEK_STROKE_DIVISOR = 24;

/** Ticks the "Defragmentation complete" state holds before the next pass. */
export const COMPLETE_HOLD_TICKS = 100;

/** Default disk geometry. 62 x 16 = 992 clusters, close to the Win95 grid. */
export const DEFAULT_COLUMNS = 62;
export const DEFAULT_ROWS = 16;
/** Fraction of movable clusters occupied at the start of a pass. */
export const DEFAULT_FILL_RATIO = 0.62;

// =============================================================================
// Rendering
// =============================================================================

/**
 * Repaint rate.
 *
 * 15fps is roughly what a real Win95 defrag redrew at, and it is also the
 * answer to two problems at once: a 60Hz loop over a large area of
 * high-contrast blocks is both a battery drain and a photosensitivity
 * hazard.
 */
export const RENDER_FPS = 15;
export const RENDER_FRAME_MS = 1000 / RENDER_FPS;

/** Cell pitch bounds, in CSS pixels. Integers only - see `computeLayout`. */
export const MIN_CELL_PX = 4;
export const MAX_CELL_PX = 12;
/** Gap between cells, in CSS pixels. */
export const CELL_GUTTER_PX = 1;

/** The window's fixed logical width, before integer scaling. */
export const WINDOW_WIDTH_PX = 480;

/** Width available to the cluster map, inside the window's padding and bevels. */
export const MAP_WIDTH_PX = WINDOW_WIDTH_PX - 12;

/**
 * The cell pitch the map will actually settle on, and the height that follows.
 *
 * Derived rather than guessed. Cells are square and the pitch is an integer,
 * so the grid's height is not free - it is whatever the width allows. Sizing
 * the client area to anything else leaves white bands above and below the map,
 * which is exactly what a first pass at this did.
 */
export const MAP_CELL_PX = Math.max(MIN_CELL_PX, Math.min(MAX_CELL_PX, Math.floor(MAP_WIDTH_PX / DEFAULT_COLUMNS)));
export const MAP_HEIGHT_PX = DEFAULT_ROWS * MAP_CELL_PX;

/** Everything in the window that is not the map: title, status, the two rows of buttons. */
const WINDOW_CHROME_HEIGHT_PX = 163;

export const WINDOW_HEIGHT_PX = MAP_HEIGHT_PX + WINDOW_CHROME_HEIGHT_PX;
/** Viewport margin the scale calculation leaves around the window. */
export const WINDOW_MARGIN_PX = 40;
/** Largest integer scale factor. Beyond 3x it stops reading as a screenshot. */
export const MAX_WINDOW_SCALE = 3;

// =============================================================================
// Audio
// =============================================================================

/**
 * Master gain, applied ahead of the compressor.
 *
 * The brief was "subtle enough to seem real". Every per-voice gain in
 * `driveAudio` is budgeted against this, and the test suite asserts each
 * scheduled envelope peak against its documented ceiling so that "subtle"
 * cannot regress unnoticed.
 */
export const AUDIO_MASTER_GAIN = 0.18;

/** Seeks arriving within this window of the previous one are dropped. */
export const AUDIO_SEEK_MIN_INTERVAL_S = 0.12;

/** Length of the shared white-noise buffer every transient reads from. */
export const AUDIO_NOISE_BUFFER_S = 1;
