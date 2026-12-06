/**
 * The Model I boards the KiCad Viewer hosts, as the system page lists them.
 *
 * The list is explicit rather than a filter over the viewer's index, so a new
 * hosted project joins the page only when someone decides it belongs; a test
 * checks every id against the committed index. What a card shows of each board
 * comes from that index, which the route reads at build time.
 */

export interface ModelIBoard {
  projectId: string;
  /** What the board is, above its title. */
  role: string;
  /** RetroStack's recommended build of its kind. */
  preferred?: boolean;
}

export const MODEL_I_BOARDS: readonly ModelIBoard[] = [
  { projectId: "trs80-model-i-a-e1", role: "Main board" },
  { projectId: "trs80-model-i-d-e1", role: "Main board" },
  { projectId: "trs80-model-i-e-e1", role: "Main board" },
  { projectId: "trs80-model-i-g-e1", role: "Main board", preferred: true },
  { projectId: "trs80-model-i-jap20-e1", role: "Japanese main board" },
  { projectId: "trs80-model-i-jap50-e1", role: "Japanese main board", preferred: true },
  { projectId: "trs80-model-i-keyboard-alps", role: "Keyboard" },
  { projectId: "trs80-model-i-expansion-interface-rev-d", role: "Expansion interface" },
  { projectId: "trs80-model-i-xrx-iii", role: "Cassette loading mod" },
];

/** A hosted project, as a board card shows it. */
export interface HostedBoard {
  id: string;
  title: string;
  revision?: string;
  /** Its size, as the viewer's library puts it: "21 sheets · 230 parts · …". */
  statsLine: string;
  /** Where the design comes from: the repository at the imported commit. */
  source: { label: string; href?: string };
}

/** A board on the page, with its hosted project. */
export interface ListedBoard {
  board: ModelIBoard;
  project: HostedBoard;
}

/** Where the KiCad Viewer shows a hosted project. */
export const viewerHref = (projectId: string) => `/tools/schematics/${projectId}/`;
