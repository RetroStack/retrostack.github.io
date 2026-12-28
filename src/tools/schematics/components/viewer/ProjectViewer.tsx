"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { Group, Panel, Separator } from "react-resizable-panels";
import { useStore } from "zustand";
import { Button } from "@/core/components/Button";
import { useIsSmallScreen, useIsTouchScreen } from "@/core/hooks/useMediaQuery";
import { ToolLayout } from "@/layout/ToolLayout";
import { BoardPane } from "@/tools/schematics/components/viewer/BoardPane";
import { Inspector } from "@/tools/schematics/components/viewer/Inspector";
import { PrintReport } from "@/tools/schematics/components/viewer/PrintReport";
import { SchematicPane } from "@/tools/schematics/components/viewer/SchematicPane";
import { SearchBox } from "@/tools/schematics/components/viewer/SearchBox";
import { ViewerHeader } from "@/tools/schematics/components/viewer/ViewerHeader";
import { useLoadedProject } from "@/tools/schematics/hooks/useLoadedProject";
import { useUrlSync } from "@/tools/schematics/hooks/useUrlSync";
import { ViewerStoreContext } from "@/tools/schematics/hooks/useViewer";
import { useViewerAgentTools, type OpenedProject } from "@/tools/schematics/hooks/useViewerAgentTools";
import { buildDeviceIndex } from "@/tools/schematics/lib/viewer/devices";
import { SCHEMATICS_PATH } from "@/tools/schematics/lib/library/projectItems";
import { downloadProjectFile } from "@/tools/schematics/lib/library/downloadProjectFile";
import type { ProjectFileText } from "@/tools/schematics/lib/storage/projectFiles";
import type { LoadedProject, ProjectReader } from "@/tools/schematics/lib/viewer/loadProject";
import { errorMessage } from "@/core/lib/errors";
import { projectTitle } from "@/tools/schematics/lib/viewer/summaries";
import { readLink, type LinkContext } from "@/tools/schematics/lib/viewer/urlState";
import { createViewerStore, type PaneId } from "@/tools/schematics/lib/viewer/viewerStore";

const PANE_LABELS: Record<PaneId, string> = { schematic: "Schematic", board: "PCB" };
const TOGGLE =
  "rounded border border-retro-grid px-2 py-0.5 text-xs text-text-secondary hover:text-text-primary aria-pressed:border-retro-cyan aria-pressed:bg-retro-cyan/15 aria-pressed:text-text-primary";
const SEPARATOR = "bg-retro-grid/60 data-[separator=active]:bg-retro-cyan data-[separator=focus]:bg-retro-cyan/70 data-[separator=hover]:bg-retro-cyan/70";

interface ProjectViewerProps {
  /** Where the project's files come from; keep it stable across renders. Absent while it is still being found. */
  reader?: ProjectReader;
  /** What to call the project until it has loaded. */
  name: string;
  /** The query pair naming the project on routes whose path does not (see useUrlSync). */
  identity?: string;
  /** Why there is no project to show, in place of loading one. */
  problem?: string;
  /** Reads the project's own file, on the route that opens one; a board the site hosts has none. Keep it stable across renders. */
  projectFile?: () => Promise<ProjectFileText>;
}

/** The viewer for one project: loads its bundle, then shows schematic, board and inspector. */
export function ProjectViewer({ reader, name, identity, problem, projectFile }: ProjectViewerProps) {
  const router = useRouter();
  const loaded = useLoadedProject(problem ? undefined : reader);
  const state: typeof loaded | { status: "problem" } = problem ? { status: "problem" } : loaded;
  const title = state.status === "ready" ? projectTitle(state.project).title : name;
  const viewRef = useRef<OpenedProject | null>(null);
  useViewerAgentTools({ viewRef, settled: state.status !== "loading", problem: state.status === "error" ? state.message : problem, identity, push: router.push, projectFile });
  return (
    <ToolLayout
      title={title}
      toolName="KiCad Viewer"
      toolNameShort="KiCad"
      printable
      /* The viewer brings its own header row, so no toolbar takes the height `tool-canvas` reserves for one. */
      className="!h-[calc(100dvh-var(--header-height))]"
    >
      {state.status === "ready" ? (
        <ProjectView loaded={state.project} identity={identity} viewRef={viewRef} projectFile={projectFile} />
      ) : (
        <div className="flex h-full flex-col font-sans">
          <ViewerHeader title={name} />
          {state.status === "loading" ? (
            <p role="status" className="m-auto px-4 text-sm text-text-muted">
              Loading project…
            </p>
          ) : (
            <div role="alert" className="m-auto max-w-lg px-4 text-center text-sm text-status-error">
              {/* A project that will not open and one that was not found: each with the way back. */}
              <p>{state.status === "error" ? state.message : problem}</p>
              {/* A load that failed may not fail twice: its files come over the network. A project that was not found has nothing to try. */}
              {state.status === "error" && (
                <p className="mt-3">
                  <Button variant="pink" size="sm" onClick={loaded.retry}>
                    Try Again
                  </Button>
                </p>
              )}
              <p className="mt-3">
                <Link href={SCHEMATICS_PATH} className="text-retro-cyan hover:underline">
                  Back to the projects
                </Link>
              </p>
            </div>
          )}
        </div>
      )}
    </ToolLayout>
  );
}

function ProjectView({ loaded, identity, viewRef, projectFile }: { loaded: LoadedProject; identity?: string; viewRef: RefObject<OpenedProject | null>; projectFile?: () => Promise<ProjectFileText> }) {
  // Why the project's file could not be handed to the browser, said beside the button that asked.
  const [downloadProblem, setDownloadProblem] = useState<string>();
  const download = () => {
    setDownloadProblem(undefined);
    projectFile?.().then(downloadProjectFile, (caught: unknown) => setDownloadProblem(`The project file could not be downloaded: ${errorMessage(caught)}`));
  };
  const { project, board } = loaded;
  // A link's view is read once, when the project opens; after that the address bar follows the view.
  const [{ store, link }] = useState(() => {
    const link: LinkContext = { instances: project.instances, netlist: loaded.netlist, crossRef: loaded.crossRef, board, devices: buildDeviceIndex(loaded) };
    const { state, pin } = readLink(window.location.search, link);
    const store = createViewerStore({ ...link, initial: state });
    if (pin) store.getState().locate(pin);
    return { store, link };
  });
  useUrlSync(store, link, identity);
  // The agent tools act on this view while it is open.
  useLayoutEffect(() => {
    viewRef.current = { loaded, store, link };
    return () => {
      viewRef.current = null;
    };
  }, [viewRef, loaded, store, link]);
  const panes = useStore(store, (state) => state.panes);
  const togglePane = useStore(store, (state) => state.togglePane);
  const inspectorOpen = useStore(store, (state) => state.panels.inspector);
  const togglePanel = useStore(store, (state) => state.togglePanel);
  // Below lg the two views stack, as side by side neither would be wide enough to use.
  const stacked = useIsSmallScreen();
  const touch = useIsTouchScreen();
  const { title, revision } = projectTitle(loaded);
  useEffect(() => {
    document.title = `${title} - KiCad Viewer - RetroStack`;
  }, [title]);
  const available: PaneId[] = board ? ["schematic", "board"] : ["schematic"];
  // Side by side, a pane stays as wide as its bar needs, and a touch screen's 44 px toggles need more than a mouse's 28 px ones.
  const paneMinSize = stacked ? 120 : touch ? 260 : 200;
  return (
    <ViewerStoreContext value={store}>
      <div className="flex h-full flex-col font-sans print:hidden">
        <ViewerHeader title={title} revision={revision}>
          <SearchBox loaded={loaded} />
          {available.map((pane) => (
            <button key={pane} type="button" aria-pressed={panes[pane]} onClick={() => togglePane(pane)} className={TOGGLE}>
              {PANE_LABELS[pane]}
            </button>
          ))}
          <button type="button" aria-pressed={inspectorOpen} onClick={() => togglePanel("inspector")} className={TOGGLE}>
            Inspector
          </button>
          {projectFile && (
            <button type="button" onClick={download} title="Save this project as a .kicad.json file, which the import page takes back" className={TOGGLE}>
              Download Project File
            </button>
          )}
          {downloadProblem && (
            <span role="alert" className="text-xs text-status-error">
              {downloadProblem}
            </span>
          )}
        </ViewerHeader>
        <Group orientation="vertical" className="min-h-0 flex-1">
          <Panel id="views" minSize={160}>
            {/* Keyed by orientation: the layout of one direction means nothing in the other. */}
            <Group key={stacked ? "stacked" : "side-by-side"} orientation={stacked ? "vertical" : "horizontal"} className="h-full">
              {panes.schematic && (
                <Panel key="schematic" id="schematic" minSize={paneMinSize}>
                  <SchematicPane loaded={loaded} />
                </Panel>
              )}
              {panes.schematic && panes.board && <Separator key="separator" className={`${stacked ? "h-1" : "w-1"} ${SEPARATOR}`} />}
              {panes.board && (
                <Panel key="board" id="board" minSize={paneMinSize}>
                  <BoardPane loaded={loaded} />
                </Panel>
              )}
            </Group>
          </Panel>
          {inspectorOpen && <Separator key="inspector-separator" className={`h-1 ${SEPARATOR}`} />}
          {inspectorOpen && (
            <Panel key="inspector" id="inspector" defaultSize="30%" minSize={100}>
              <Inspector loaded={loaded} />
            </Panel>
          )}
        </Group>
      </div>
      <PrintReport loaded={loaded} title={`${title}${revision ? ` · Rev ${revision}` : ""}`} />
    </ViewerStoreContext>
  );
}
