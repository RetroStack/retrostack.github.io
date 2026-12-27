/**
 * The KiCad Viewer's agent tools, bound to the project view.
 *
 * `ProjectViewer` registers them on both viewer routes while the project is
 * still loading, so a call made on arrival waits for it, and one made when it
 * cannot be opened fails with the page's reason. Each tool reads the viewer's
 * store as it is when the call runs, and changes it through the actions the
 * panes, the search box and the inspector call.
 *
 * @module tools/schematics/hooks/useViewerAgentTools
 */

import { useRef, type RefObject } from "react";
import { useAgentTools } from "@/core/agent/hooks/useAgentTools";
import { pageText, textOutput } from "@/core/agent/lib/files";
import { PROJECT_FILE_MEDIA_TYPE, type ProjectFileText } from "@/tools/schematics/lib/storage/projectFiles";
import { AgentToolError } from "@/core/agent/lib/registry";
import { readCapture } from "@/tools/schematics/hooks/useCapture";
import { kicadGoToBinding } from "@/tools/schematics/lib/agent/navigation";
import { VIEWER_SPECS } from "@/tools/schematics/lib/agent/specs";
import {
  checkMarks,
  describeAnnotation,
  describeCapture,
  describeLayers,
  describeResult,
  describeSelected,
  describeSheet,
  describeView,
  findSheet,
  resolveItem,
} from "@/tools/schematics/lib/agent/viewer";
import { annotationsOnNets } from "@/tools/schematics/lib/annotations/attachedAnnotations";
import { createAnchorResolver } from "@/tools/schematics/lib/annotations/resolveAnchors";
import { reportLines } from "@/tools/schematics/lib/import/reportSummary";
import { captureJson } from "@/tools/schematics/lib/scope/captureTypes";
import type { LoadedProject } from "@/tools/schematics/lib/viewer/loadProject";
import { buildDeviceReport, buildNetReport, netReportTsv, unitCounts } from "@/tools/schematics/lib/viewer/netReport";
import { buildSearchIndex, searchIndex } from "@/tools/schematics/lib/viewer/netSearch";
import { selectedDevices, selectedNets } from "@/tools/schematics/lib/viewer/selection";
import { projectTitle, selectionReportText, sheetLabel, sourceLicense, sourceLine } from "@/tools/schematics/lib/viewer/summaries";
import { hasPart, writeLink, type LinkContext } from "@/tools/schematics/lib/viewer/urlState";
import type { FocusTarget, PaneId, PanelId, ViewerStore } from "@/tools/schematics/lib/viewer/viewerStore";
import { errorMessage } from "@/core/lib/errors";
import { useLatest } from "@/core/hooks/useLatest";

/** A project open in the viewer: what it loaded, the view's store, and what links are written from. */
export interface OpenedProject {
  loaded: LoadedProject;
  store: ViewerStore;
  link: LinkContext;
}

export interface ViewerAgentState {
  /** The open project, set by the project view once the project has loaded. */
  viewRef: RefObject<OpenedProject | null>;
  /** Whether the page has settled: the project loaded, or failed to. */
  settled: boolean;
  /** Why the project could not be opened. */
  problem?: string;
  /** The query pair naming the project on routes whose path does not (see useUrlSync). */
  identity?: string;
  push(href: string): void;
  /** Reads the project's own file, as the header's Download does; absent for a board the site hosts. */
  projectFile?: () => Promise<ProjectFileText>;
}

const PANES: PaneId[] = ["schematic", "board"];
const PANELS: PanelId[] = ["inspector", "sheets", "layers"];
/** Pins listed per selected item in `kicad_get_selection`'s data; the text formats list them all. */
const PIN_ROWS = 50;

export function useViewerAgentTools(state: ViewerAgentState): void {
  const latest = useLatest(state);
  // Built on first use and kept for the project: the search box's index and the notes' anchors.
  const derived = useRef<{ loaded: LoadedProject; index: ReturnType<typeof buildSearchIndex>; resolve: ReturnType<typeof createAnchorResolver> } | null>(null);

  const open = () => {
    const opened = latest.current.viewRef.current;
    if (!opened) throw new AgentToolError("unavailable", `The project could not be opened: ${latest.current.problem ?? "it did not load"}`);
    return opened;
  };
  const lookups = ({ loaded, link }: OpenedProject) => {
    if (derived.current?.loaded !== loaded) derived.current = { loaded, index: buildSearchIndex(loaded, link.devices), resolve: createAnchorResolver(loaded) };
    return derived.current;
  };
  /** The address of what is on screen, as the address bar shows it once it catches up. */
  const linkTo = ({ store, link }: OpenedProject) => {
    const query = [latest.current.identity, writeLink(store.getState(), link)].filter(Boolean).join("&");
    return `${window.location.origin}${window.location.pathname}${query ? `?${query}` : ""}`;
  };
  /** Each selected item with its report, as the inspector lists them. */
  const reports = ({ loaded, store }: OpenedProject) => {
    const units = unitCounts(loaded);
    return store.getState().selection.items.map((item) => ({ item, report: item.kind === "net" ? buildNetReport(loaded, item, units) : buildDeviceReport(loaded, item.ref, units) }));
  };
  /** The notes on the selected nets and parts, as the inspector shows them beside its tables. */
  const attachedNotes = (opened: OpenedProject) => {
    const { selection } = opened.store.getState();
    const { sch, pcb } = selectedNets(selection);
    const { resolve } = lookups(opened);
    return annotationsOnNets(opened.loaded.annotations, resolve, sch, pcb, selectedDevices(selection)).map(({ annotation, anchors }) =>
      describeAnnotation(opened.loaded, resolve, annotation, anchors),
    );
  };
  /** A pin as REF:PIN, where the views would show it. */
  const pinTarget = ({ loaded }: OpenedProject, text: string): FocusTarget => {
    const match = /^([^:\s]+):([^:\s]+)$/.exec(text.trim());
    if (!match) throw new AgentToolError("invalid-input", `Give the pin as REF:PIN, such as U1:5, not "${text}".`);
    const ref = match[1]!;
    const pin = match[2]!;
    const node = loaded.netlist.nets.flatMap((net) => net.nodes).find((candidate) => candidate.ref === ref && candidate.pin === pin);
    if (node) return { ref, pin, sheet: node.sheet, symbol: node.symbol };
    const pad = loaded.board?.footprints.find((footprint) => footprint.reference === ref)?.pads.some((candidate) => candidate.number === pin);
    if (pad) return { ref, pin };
    throw new AgentToolError("not-found", `No pin ${ref}:${pin} in the schematic or on the board.`);
  };

  useAgentTools(
    VIEWER_SPECS,
    {
      kicad_get_project: () => {
        const opened = open();
        const { loaded, store } = opened;
        const { title, revision } = projectTitle(loaded);
        const { project, board, annotations, annotationsProblem, importReport } = loaded;
        const importNotes = importReport ? reportLines(importReport) : [];
        return {
          title,
          ...(revision && { revision }),
          name: project.name,
          source: sourceLine(project.source),
          // The licence the design's repository gives it under, where the bundle records one.
          ...(sourceLicense(project.source) && { license: sourceLicense(project.source) }),
          counts: project.stats,
          sheets: project.instances.map((instance) => ({ sheet: sheetLabel(instance), name: instance.depth === 0 ? "Root" : instance.name, page: instance.page })),
          board: board ? { footprints: board.footprints.length, layers: describeLayers(loaded, store.getState().hiddenLayers) } : null,
          notes: annotations.items.length,
          ...(annotationsProblem && { notesProblem: `annotations/index.json could not be read: ${annotationsProblem}` }),
          // What the inspector lists as Import notes: what was skipped, and where the schematic and the board disagree.
          ...(importNotes.length > 0 && { importNotes }),
          view: describeView(loaded, store.getState(), linkTo(opened)),
        };
      },
      kicad_find_items: ({ query, limit }) => {
        const opened = open();
        return { results: searchIndex(lookups(opened).index, query, limit ?? 12).map((result) => describeResult(opened.loaded, result)) };
      },
      kicad_select_items: ({ items, mode, clear }, ctx) => {
        const opened = open();
        const { loaded, link, store } = opened;
        if (!items && !clear) throw new AgentToolError("invalid-input", "Give items to select, or clear.");
        // Every item is found before anything changes, so a call naming one wrongly selects nothing.
        const { index } = lookups(opened);
        const picked = (items ?? []).map((token) => resolveItem(loaded, link.devices, index, token));
        ctx.commit(() => {
          const actions = store.getState();
          if (clear) actions.clearSelection();
          picked.forEach((item, i) => {
            // The first item as the mode says; the rest join it, as Shift+clicks after a click.
            const how = mode === "toggle" ? "toggle" : i === 0 ? (mode ?? "replace") : "add";
            if (item.kind === "net") actions.pickNet("schematic", item.net, how, "external");
            else if (item.kind === "board-net") actions.pickNet("board", item.net, how, "external");
            else if (item.kind === "device") actions.pickDevice("schematic", item.ref, how, "external");
            else {
              // As the search box does with a pin: its net, then the pin itself on its sheet and board.
              actions.pickNet(item.side, item.net, how, "external");
              if (how !== "toggle") actions.locate({ ref: item.ref, pin: item.pin, ...(item.sheet !== undefined && { sheet: item.sheet, symbol: item.symbol }) });
            }
          });
        });
        const sheet = loaded.project.instances.find((instance) => instance.path === store.getState().sheetPath);
        return {
          selected: reports(opened).map(({ item, report }) => describeSelected(loaded, link.devices, item, report, 0)),
          ...(sheet && { sheet: sheetLabel(sheet) }),
        };
      },
      kicad_get_selection: ({ format, offset, limit }) => {
        const opened = open();
        const { loaded, link } = opened;
        const list = reports(opened);
        if (format === "tsv" || format === "report") {
          if (list.length === 0) throw new AgentToolError("conflict", "Nothing is selected, so the inspector offers no Copy or Print.");
          const { title, revision } = projectTitle(loaded);
          const text =
            format === "tsv"
              ? netReportTsv(loaded, list.map(({ report }) => report))
              : selectionReportText(loaded, `${title}${revision ? ` · Rev ${revision}` : ""}`, link.devices.byRef, list);
          return { format, ...pageText(text, { offset, limit }) };
        }
        if (list.length === 0) {
          return { selected: 0, items: [], note: "Nothing is selected. kicad_select_items selects; kicad_get_notes lists the project's notes, as the inspector does now." };
        }
        return {
          selected: list.length,
          items: list.map(({ item, report }) => describeSelected(loaded, link.devices, item, report, PIN_ROWS)),
          notes: attachedNotes(opened),
        };
      },
      kicad_set_view: (input, ctx) => {
        const opened = open();
        const { loaded, store } = opened;
        const before = store.getState();
        // Everything is checked before anything changes, so a call that cannot be done changes nothing.
        const sheet = input.sheet === undefined ? undefined : findSheet(loaded.project.instances, input.sheet, before.sheetPath);
        const pin = input.locate === undefined ? undefined : pinTarget(opened, input.locate);
        const wantsBoard = input.panes?.board || input.panels?.layers || input.boardSide || input.showLayers || input.hideLayers || input.zoom?.board;
        if (!before.hasBoard && wantsBoard) throw new AgentToolError("conflict", "This project has no board.");
        const layers = new Set(loaded.board?.layers.map((layer) => layer.name));
        const unknown = [...(input.showLayers ?? []), ...(input.hideLayers ?? [])].filter((name) => !layers.has(name));
        if (unknown.length > 0) throw new AgentToolError("not-found", `No board layer ${unknown.join(", ")}; kicad_get_project lists them.`);
        const panes = { schematic: input.panes?.schematic ?? before.panes.schematic, board: input.panes?.board ?? before.panes.board };
        if (!panes.schematic && !panes.board) throw new AgentToolError("conflict", "The last open view cannot be closed.");
        const closed = PANES.filter((pane) => input.zoom?.[pane] && !panes[pane]);
        if (closed.length > 0) throw new AgentToolError("conflict", `The ${closed.join(" and ")} view is closed; open it with panes to zoom it.`);
        const marks = input.marks === undefined ? undefined : checkMarks(input.marks, (ref) => hasPart(opened.link, ref));

        ctx.commit(() => {
          const actions = store.getState();
          if (sheet) actions.showSheet(sheet.path);
          // Panes open before others close, as the last open one never closes.
          for (const pane of [...PANES.filter((one) => panes[one]), ...PANES.filter((one) => !panes[one])]) {
            if (store.getState().panes[pane] !== panes[pane]) actions.togglePane(pane);
          }
          for (const panel of PANELS) if (input.panels?.[panel] !== undefined && store.getState().panels[panel] !== input.panels[panel]) actions.togglePanel(panel);
          for (const pane of PANES) {
            if (input.follow?.[pane] !== undefined) actions.setFollowSelection(pane, input.follow[pane]);
            if (input.zoomToFit?.[pane] !== undefined) actions.setZoomToFit(pane, input.zoomToFit[pane]);
          }
          if (input.boardSide && input.boardSide !== store.getState().boardSide) actions.flipBoard();
          for (const layer of input.showLayers ?? []) if (store.getState().hiddenLayers.has(layer)) actions.toggleLayer(layer);
          for (const layer of input.hideLayers ?? []) if (!store.getState().hiddenLayers.has(layer)) actions.toggleLayer(layer);
          if (pin) actions.locate(pin);
          if (marks) actions.setMarks(marks);
        });
        // Once a pane opened above has its view, which applies a zoom made after it opened.
        if (input.zoom) ctx.commit(() => PANES.forEach((pane) => input.zoom?.[pane] && store.getState().zoomPane(pane, input.zoom[pane])));
        return describeView(loaded, store.getState(), linkTo(opened));
      },
      kicad_get_sheet: ({ sheet }) => {
        const opened = open();
        const { loaded, link, store } = opened;
        const { sheetPath } = store.getState();
        const instance = sheet === undefined ? loaded.project.instances.find((candidate) => candidate.path === sheetPath)! : findSheet(loaded.project.instances, sheet, sheetPath);
        return describeSheet(loaded, link.devices, instance);
      },
      kicad_download_project: async ({ id, download, offset, limit }) => {
        open();
        const { projectFile } = latest.current;
        // The header offers no Download on a hosted board.
        if (!projectFile) throw new AgentToolError("conflict", "This is a board the site hosts, which has no project file to download. kicad_get_project names its source.");
        if (id !== undefined) throw new AgentToolError("invalid-input", "Here the open project is the one downloaded: leave id out.");
        const file = await projectFile();
        return textOutput(file.text, { name: file.name, type: PROJECT_FILE_MEDIA_TYPE, download, offset, limit });
      },
      kicad_get_notes: async ({ selected, id, samples, offset, limit }) => {
        const opened = open();
        const { loaded } = opened;
        const { resolve } = lookups(opened);
        const problem = loaded.annotationsProblem && { problem: `annotations/index.json could not be read: ${loaded.annotationsProblem}` };
        if (id === undefined) {
          if (samples) throw new AgentToolError("invalid-input", "samples needs the id of a capture.");
          const notes = selected ? attachedNotes(opened) : loaded.annotations.items.map((annotation) => describeAnnotation(loaded, resolve, annotation));
          return { notes, ...problem };
        }
        const annotation = loaded.annotations.items.find((candidate) => candidate.id === id);
        if (!annotation) throw new AgentToolError("not-found", `No note ${id}; kicad_get_notes lists them.`);
        const described = describeAnnotation(loaded, resolve, annotation);
        if (annotation.kind !== "waveform") {
          if (samples) throw new AgentToolError("conflict", `${id} is a ${described.kind}, not a capture.`);
          return described;
        }
        // As the inspector's scope screen reads it.
        const capture = await readCapture(loaded.reader.annotations, annotation.capture).catch((error: unknown) => {
          throw new AgentToolError("unavailable", `The capture could not be read: ${errorMessage(error)}`);
        });
        if (samples) return { id, ...pageText(captureJson(capture), { offset, limit }) };
        return { ...described, ...describeCapture(capture) };
      },
      kicad_go_to: (input) => kicadGoToBinding(latest.current.push)(input),
    },
    { ready: state.settled },
  );
}
