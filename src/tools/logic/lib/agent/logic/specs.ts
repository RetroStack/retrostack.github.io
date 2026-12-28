/**
 * The Logic Simulator's agent tools.
 *
 * The schematic is the document. Edits to it land on the undo stack, so
 * placing, wiring, moving and deleting are edits. So does a schematic
 * replaced by New or Open: history watches the document, and one undo
 * brings the old sheet back. Those two are destructive all the same,
 * because the stack is the only way back - the page stores no copy, so a
 * reload ends it - and they ask, as the page's own buttons do, only over a
 * sheet with changes that are in no file.
 *
 * Devices, wires, junctions and decorations are named by the ids the
 * editor gives them (D1, W3, J2, R4); `logic_get_schematic` lists them.
 *
 * @module tools/logic/lib/agent/logic/specs
 */

import type { AgentSurfaces } from "@/core/agent/lib/coverage";
import { downloadArgument, fileArgument, pageArguments } from "@/core/agent/lib/files";
import { FONT_FAMILIES } from "@/tools/logic/lib/decoration-fonts";
import { s } from "@/core/agent/lib/schema";
import { defineAgentTool, type AgentConfirmation } from "@/core/agent/lib/types";
import { NEW_OVER_UNSAVED_SCHEMATIC, OPEN_OVER_UNSAVED_SCHEMATIC } from "@/tools/logic/lib/unsaved-work";

const id = (description: string) => s.string({ minLength: 2, maxLength: 32, description });
const ids = (description: string) => s.array(id("An id"), { minItems: 1, maxItems: 500, description });
const coordinate = (description: string) => s.number({ minimum: -100_000, maximum: 100_000, description });

/** One end of a wire: a device's pin, a junction, or a point on a wire where a junction is made. */
const wireEnd = (description: string) =>
  s.object(
    {
      device: id("A device id, with pin"),
      pin: s.string({ minLength: 1, description: "The pin's name, as logic_list_devices gives it" }),
      junction: id("Or a junction id"),
      wire: id("Or a wire id, with x and y on it: a junction is made there"),
      x: coordinate("For wire: where on it"),
      y: coordinate("For wire: where on it"),
    },
    { description },
  );

/** Config as the Properties panel sets it: each value written as text, read as the key's type. */
const configEntries = (description: string) =>
  s.array(s.object({ key: s.string({ minLength: 1 }), value: s.string({ description: "As text: true or false; a number in the field's range; a fraction from 0 to 1 for a percentage; names separated by commas, or a JSON array, for a list; or text" }) }, { required: ["key", "value"] }), {
    maxItems: 64,
    description,
  });

const style = s.object(
  {
    strokeColor: s.string({ description: "A CSS colour" }),
    strokeWidth: s.number({ minimum: 0, maximum: 50 }),
    fillColor: s.string({ description: "A CSS colour, or none" }),
    opacity: s.number({ minimum: 0, maximum: 1 }),
    strokeStyle: s.enumOf(["solid", "dashed", "dotted", "dash-dot", "dash-dot-dot"]),
    fillPattern: s.enumOf(["solid", "diagonal-lines", "cross-hatch", "horizontal-lines", "vertical-lines", "dots"]),
  },
  { description: "How it is drawn; fields left out keep their values" },
);

const STROKE_STYLES = ["solid", "dashed", "dotted", "dash-dot", "dash-dot-dot"] as const;
const point = (description: string) => s.object({ x: coordinate("Across"), y: coordinate("Down") }, { required: ["x", "y"], description });
const color = (description: string) => s.string({ minLength: 1, maxLength: 64, description });

/** What the Properties panel sets besides the style: each field for the kinds that have it. */
const decorationProperties = s.object(
  {
    rotation: s.number({ minimum: -360, maximum: 720, description: "Any kind: degrees" }),
    width: s.number({ minimum: 10, maximum: 100_000, description: "A rectangle, or an image (20 or more)" }),
    height: s.number({ minimum: 10, maximum: 100_000, description: "A rectangle, or an image (20 or more)" }),
    radius: s.number({ minimum: 10, maximum: 100_000, description: "A circle" }),
    radiusX: s.number({ minimum: 10, maximum: 100_000, description: "An ellipse" }),
    radiusY: s.number({ minimum: 10, maximum: 100_000, description: "An ellipse" }),
    cornerRadius: s.number({ minimum: 0, maximum: 50_000, description: "A rectangle" }),
    borderRadius: s.number({ minimum: 0, maximum: 50_000, description: "An image" }),
    startAngle: s.number({ minimum: 0, maximum: 360, description: "A circle or ellipse drawn as an arc: where it starts, in degrees" }),
    endAngle: s.number({ minimum: 0, maximum: 720, description: "Where the arc ends; past 360 when it runs through the start of the turn" }),
    arc: s.boolean({ description: "false makes a circle or ellipse whole again" }),
    start: point("A line or a bezier: its first end"),
    end: point("A line or a bezier: its other end"),
    controlPoint1: point("A bezier: its first control point"),
    controlPoint2: point("A bezier: its second control point"),
    fontFamily: s.enumOf(FONT_FAMILIES, { description: "A text" }),
    fontWeight: s.enumOf(["normal", "bold"]),
    fontStyle: s.enumOf(["normal", "italic"]),
    textDecoration: s.enumOf(["none", "underline", "line-through", "underline line-through"]),
    textAnchor: s.enumOf(["start", "middle", "end"]),
    textColor: color("A text: a CSS colour"),
    backgroundColor: color("A text: a CSS colour, or none"),
    borderColor: color("A text: a CSS colour, or none for no border"),
    borderWidth: s.number({ minimum: 1, maximum: 10, description: "A text's border" }),
    borderStyle: s.enumOf(STROKE_STYLES),
    padding: s.number({ minimum: 0, maximum: 50, description: "A text: inside its border" }),
    preserveAspectRatio: s.boolean({ description: "An image" }),
  },
  { description: "Size, rotation, arc, points and text formatting; fields left out keep their values, and a field the kind does not have is refused" },
);

// --- The schematic -----------------------------------------------------------

export const logicGetState = defineAgentTool({
  name: "logic_get_state",
  title: "Read the simulator's state",
  description:
    "Read the simulator's state: mode, counts, selection, clock, queue, undo, unsaved work, any notice. Start here; logic_get_schematic lists what is on the sheet. " +
    "file is the file in Files the sheet belongs to (its path, and unsaved: whether the sheet has work the file does not), or null. " +
    "runtime.stoppedAt names the breakpoints a run in debug mode stopped at; recoverable says a previous visit left a sheet unsaved (logic_recover).",
  inputSchema: s.object({}),
  effect: "read",
  untrustedOutput: true,
});

export const logicGetSchematic = defineAgentTool({
  name: "logic_get_schematic",
  title: "Read the schematic",
  description: "Read the schematic: devices, wires, junctions, decorations and groups. Devices come with their config and position, wires with their ends, a page at a time.",
  inputSchema: s.object({ ...pageArguments }),
  effect: "read",
  untrustedOutput: true,
});

export const logicListDevices = defineAgentTool({
  name: "logic_list_devices",
  title: "Look up devices",
  description:
    "Look up the device catalog by category or search, or one device type's pins and config. Basic devices only unless advanced is true.",
  inputSchema: s.object({
    type: s.string({ minLength: 1, description: "A device type, such as AND or 74LS00: its pins and config" }),
    category: s.string({ description: "Only this category, such as gates" }),
    search: s.string({ description: "Text in the name, type or description" }),
    advanced: s.boolean({ description: "Include the advanced devices, as the catalog's toggle does" }),
  }),
  effect: "read",
  untrustedOutput: true,
});

export const logicPlaceDevice = defineAgentTool({
  name: "logic_place_device",
  title: "Place a device",
  description: "Place a device on the sheet, as picking it from the catalog and clicking does. Returns its id.",
  inputSchema: s.object(
    {
      type: s.string({ minLength: 1, description: "The device type, from logic_list_devices" }),
      x: coordinate("Where, on the sheet's grid"),
      y: coordinate("Where, on the sheet's grid"),
      config: configEntries("Config to set, as the Properties panel does: keys from logic_list_devices"),
    },
    { required: ["type", "x", "y"] },
  ),
  effect: "edit",
  untrustedOutput: true,
});

export const logicConnect = defineAgentTool({
  name: "logic_connect",
  title: "Draw a wire",
  description: "Draw a wire between two pins, a pin and a junction, or onto a wire, as clicking them does. Returns its id.",
  inputSchema: s.object({ from: wireEnd("Where the wire starts"), to: wireEnd("Where it ends") }, { required: ["from", "to"] }),
  effect: "edit",
  untrustedOutput: true,
});

export const logicDeleteItems = defineAgentTool({
  name: "logic_delete_items",
  title: "Delete items",
  description: "Delete devices, wires, junctions or decorations by id, as Delete does. Undo brings them back.",
  inputSchema: s.object({ ids: ids("What to delete") }, { required: ["ids"] }),
  effect: "edit",
  untrustedOutput: true,
});

export const logicMoveItems = defineAgentTool({
  name: "logic_move_items",
  title: "Move items",
  description: "Move devices and decorations by an offset, as dragging does; wires follow their devices. Several move as one, as a drag on a selection does.",
  inputSchema: s.object({ ids: ids("What to move"), dx: coordinate("Right by"), dy: coordinate("Down by") }, { required: ["ids", "dx", "dy"] }),
  effect: "edit",
  untrustedOutput: true,
});

export const logicArrange = defineAgentTool({
  name: "logic_arrange",
  title: "Arrange items",
  description: "Rotate, flip, align, distribute, duplicate, group, lock or reorder items. As the action toolbar does.",
  inputSchema: s.object(
    {
      op: s.enumOf([
        "rotate_cw",
        "rotate_ccw",
        "flip_horizontal",
        "flip_vertical",
        "align_left",
        "align_center",
        "align_right",
        "align_top",
        "align_middle",
        "align_bottom",
        "distribute_horizontal",
        "distribute_vertical",
        "duplicate",
        "group",
        "ungroup",
        "lock",
        "unlock",
        "to_front",
        "forward",
        "backward",
        "to_back",
      ]),
      ids: ids("The items, as the selection; lock and the order ones take decorations"),
    },
    { required: ["op", "ids"] },
  ),
  effect: "edit",
  untrustedOutput: true,
});

export const logicSelect = defineAgentTool({
  name: "logic_select",
  title: "Select items",
  description: "Select items by id, or clear the selection. As clicking does: a member of a group selects its whole group. The Properties panel shows the selection.",
  inputSchema: s.object({ ids: s.array(id("An id"), { maxItems: 500, description: "What to select; empty clears" }) }, { required: ["ids"] }),
  effect: "view",
  untrustedOutput: true,
});

export const logicConfigureDevice = defineAgentTool({
  name: "logic_configure_device",
  title: "Configure a device",
  description:
    "Set a device's config and its pins' options, as the Properties panel does. Pin options are inverted, openCollector and terminated. " +
    "A config that takes pins away leaves their wires on the sheet with that end loose, and returns them as detachedWires. " +
    "A Schematic device whose sub-sheet cannot be read or built returns the reason as problem; its outputs are Invalid until the sheet is put right.",
  inputSchema: s.object(
    {
      device: id("The device"),
      config: configEntries("Keys to set; logic_list_devices gives each device type's keys"),
      pinOptions: s.array(
        s.object(
          { pin: s.string({ minLength: 1 }), option: s.enumOf(["inverted", "openCollector", "terminated"]), value: s.boolean() },
          { required: ["pin", "option", "value"] },
        ),
        { maxItems: 64 },
      ),
    },
    { required: ["device"] },
  ),
  effect: "edit",
  untrustedOutput: true,
});

export const logicAddDecoration = defineAgentTool({
  name: "logic_add_decoration",
  title: "Draw a decoration",
  description:
    "Draw a line, rectangle, circle, ellipse, text, bezier or image on the sheet. As the drawing tools do; returns its id.",
  inputSchema: s.object(
    {
      kind: s.enumOf(["line", "rectangle", "circle", "ellipse", "text", "bezier", "image"]),
      x: coordinate("A line's or bezier's start; a rectangle's, image's or text's top left; a circle's or ellipse's centre"),
      y: coordinate("As x"),
      x2: coordinate("A line's or bezier's end"),
      y2: coordinate("A line's or bezier's end"),
      width: s.number({ minimum: 1, maximum: 100_000, description: "A rectangle's or image's width; an ellipse's horizontal radius" }),
      height: s.number({ minimum: 1, maximum: 100_000, description: "A rectangle's or image's height; an ellipse's vertical radius" }),
      radius: s.number({ minimum: 1, maximum: 100_000, description: "A circle's radius" }),
      text: s.string({ maxLength: 2000, description: "A text's words" }),
      fontSize: s.number({ minimum: 4, maximum: 400 }),
      image: fileArgument("An image's picture: PNG, JPEG, GIF, SVG or WebP"),
      style,
    },
    { required: ["kind", "x", "y"] },
  ),
  effect: "edit",
  untrustedOutput: true,
});

export const logicEditDecoration = defineAgentTool({
  name: "logic_edit_decoration",
  title: "Change a decoration",
  description:
    "Change a decoration in place, as its Properties do: style, size, rotation, text, picture, points. " +
    "properties holds the size, rotation, arc, points and text formatting. It keeps its id, its place in the stack, its lock and its group.",
  inputSchema: s.object(
    {
      id: id("The decoration"),
      style,
      properties: decorationProperties,
      text: s.string({ maxLength: 2000 }),
      fontSize: s.number({ minimum: 4, maximum: 400 }),
      image: fileArgument("An image frame's picture, in place of the one it holds: PNG, JPEG, GIF, SVG or WebP"),
      addPoint: s.object({ x: coordinate("Where"), y: coordinate("Where") }, { required: ["x", "y"], description: "A bezier: a point added at the nearest segment" }),
      removePoint: s.integer({ minimum: 0, description: "A bezier: the index of a point to remove" }),
    },
    { required: ["id"] },
  ),
  effect: "edit",
  untrustedOutput: true,
});

export const logicUseClipboard = defineAgentTool({
  name: "logic_use_clipboard",
  title: "Copy, cut or paste",
  description: "Copy or cut items by id, or paste what was copied, as Ctrl+C, X and V do. Pasted items are selected and returned.",
  inputSchema: s.object({ op: s.enumOf(["copy", "cut", "paste"]), ids: s.array(id("An id"), { maxItems: 500, description: "For copy and cut" }) }, { required: ["op"] }),
  effect: "edit",
  untrustedOutput: true,
});

export const logicEditHistory = defineAgentTool({
  name: "logic_edit_history",
  title: "Undo or redo",
  description: "Undo or redo the last change to the schematic, as Ctrl+Z and Ctrl+Y do.",
  inputSchema: s.object({ op: s.enumOf(["undo", "redo"]) }, { required: ["op"] }),
  effect: "edit",
  untrustedOutput: false,
});

export const logicNewSchematic = defineAgentTool({
  name: "logic_new_schematic",
  title: "Start a new schematic",
  description: "Clear the sheet for a new schematic, as New does. Asks first when the sheet has unsaved changes.",
  inputSchema: s.object({}),
  effect: "destructive",
  untrustedOutput: false,
  confirm: () => NEW_OVER_UNSAVED_SCHEMATIC,
});

export const logicRecover = defineAgentTool({
  name: "logic_recover",
  title: "Recover unsaved changes",
  description: "Recover or discard the sheet a previous visit left unsaved, as the recovery dialog does. The user confirms first.",
  inputSchema: s.object({ action: s.enumOf(["recover", "discard"]) }, { required: ["action"] }),
  effect: "destructive",
  untrustedOutput: false,
  confirm: ({ action }) =>
    action === "recover"
      ? { title: "Recover the unsaved changes?", message: "The sheet in the editor is replaced by the one a previous visit left unsaved.", confirmLabel: "Recover" }
      : { title: "Discard the unsaved changes?", message: "The sheet a previous visit left unsaved is deleted for good.", confirmLabel: "Discard" },
});

export const logicOpenFile = defineAgentTool({
  name: "logic_open_file",
  title: "Open a schematic",
  description:
    "Open a saved schematic or snapshot, as Open does; it replaces the sheet. Asks first when the sheet has unsaved changes. " +
    "Returns the file's kind (circuit or snapshot), and migratedFrom when it was of an older format. " +
    "A circuit given by its path in Files becomes the sheet's file, as the strip's Open makes it: logic_save_schematic then writes it back. A snapshot or any other file there, and one given as text or base64, is read as a sheet that belongs to no file.",
  inputSchema: s.object({ file: fileArgument("A schematic as Download writes it (.json)") }, { required: ["file"] }),
  effect: "destructive",
  confirm: () => OPEN_OVER_UNSAVED_SCHEMATIC,
  untrustedOutput: true,
});

export const logicSaveFile = defineAgentTool({
  name: "logic_save_file",
  title: "Save the schematic",
  description: "Save the schematic to a file as Download does: the circuit, or a snapshot with every device's state. Returns it a page at a time; download: true saves it.",
  inputSchema: s.object({ kind: s.enumOf(["circuit", "snapshot"]), download: downloadArgument, ...pageArguments }),
  effect: "export",
  untrustedOutput: true,
});

/**
 * What is asked before an agent's save writes over a file in Files: Files
 * keeps no earlier version. The binding names the file.
 */
export const SAVE_OVER_SCHEMATIC_FILE: AgentConfirmation = {
  title: "Save Over the File?",
  message: "The sheet's file in Files is replaced by the sheet. Files keeps no earlier version of it.",
  confirmLabel: "Save",
};

export const logicSaveSchematic = defineAgentTool({
  name: "logic_save_schematic",
  title: "Save the schematic to Files",
  description:
    "Save the sheet to its file in Files, as the strip's Save does, or to a new file there with path. " +
    "Without path it writes the file logic_get_state names, and is refused where there is none or it is locked. It asks first before it writes over that file. " +
    "With path it makes a new file and takes it as the sheet's, as Save As does: a path that is taken is refused, the folder has to be there, and .wgl.json is added to a name with no extension. " +
    "It writes a circuit, without runtime state. Returns the file's path. For a file to download, use logic_save_file.",
  inputSchema: s.object({
    path: s.string({ minLength: 2, maxLength: 1000, description: "Where to save a new file, as a path in Files: /Schematics/adder.wgl.json (default: the sheet's file)" }),
  }),
  // A file in Files has no undo: what a save writes over is gone.
  effect: "destructive",
  confirm: () => SAVE_OVER_SCHEMATIC_FILE,
  untrustedOutput: true,
});

export const logicExportImage = defineAgentTool({
  name: "logic_export_image",
  title: "Export an image",
  description: "Export the schematic as PNG, SVG or PDF, as the Export dialog does. download: true saves it. An SVG comes back as text: ask for the rest of a long one at nextOffset.",
  inputSchema: s.object(
    {
      format: s.enumOf(["png", "svg", "pdf"]),
      padding: s.number({ minimum: 0, maximum: 500, description: "Space around the drawing (default 20)" }),
      scale: s.number({ minimum: 0.5, maximum: 8, description: "PNG: pixels per unit (default 2)" }),
      pageSize: s.enumOf(["a4", "letter", "custom"], { description: "PDF: the page (default a4)" }),
      pixelsPerMm: s.number({ minimum: 0.5, maximum: 50, description: "PDF: units per millimetre (default 3.78)" }),
      download: downloadArgument,
      // An SVG comes back as text, which a long one gives a page at a time.
      ...pageArguments,
    },
    { required: ["format"] },
  ),
  effect: "export",
  untrustedOutput: true,
});

// --- Simulation ------------------------------------------------------------------

export const logicSetMode = defineAgentTool({
  name: "logic_set_mode",
  title: "Edit, run or debug",
  description:
    "Switch between editing, running and debugging, as the mode buttons do. Run resets and starts the clock; debug steps. " +
    "Run resets a snapshot's state as well; debug keeps it, and goes on from where the snapshot was saved.",
  inputSchema: s.object({ mode: s.enumOf(["edit", "run", "debug"]) }, { required: ["mode"] }),
  effect: "edit",
  untrustedOutput: false,
});

export const logicControlRuntime = defineAgentTool({
  name: "logic_control_runtime",
  title: "Play, pause or step",
  description:
    "Play, pause, reset or step the simulation, or set its clock, as the Runtime panel does. Step records the sniffers after each step. " +
    "In debug mode a run stops by itself when a Breakpoint device's condition becomes true: running is then false.",
  inputSchema: s.object(
    {
      op: s.enumOf(["play", "pause", "reset", "step", "set_clock"]),
      steps: s.integer({
        minimum: 1,
        maximum: 1000,
        description: "For step (default 1). A step runs one level of propagation; the tick advances when a step leaves nothing queued",
      }),
      intervalMs: s.integer({ minimum: 0, maximum: 10_000, description: "For set_clock: ms per tick, 0 as fast as it goes" }),
    },
    { required: ["op"] },
  ),
  effect: "edit",
  untrustedOutput: false,
});

export const logicClickDevice = defineAgentTool({
  name: "logic_click_device",
  title: "Click a device",
  description: "Click a switch, button or other device in run mode, as clicking it on the sheet does. A DIP switch takes target sw0, sw1 and so on.",
  inputSchema: s.object({ device: id("The device"), target: s.string({ description: "The part clicked, where a device has several" }) }, { required: ["device"] }),
  effect: "edit",
  untrustedOutput: true,
});

export const logicReadSignals = defineAgentTool({
  name: "logic_read_signals",
  title: "Read signals",
  description: "Read devices' pins and state now: 1, 0, Z (floating), X (invalid), or a bus's value. Without devices it reads them all.",
  inputSchema: s.object({ devices: s.array(id("A device id"), { maxItems: 200 }) }),
  effect: "read",
  untrustedOutput: true,
});

export const logicEditSniffers = defineAgentTool({
  name: "logic_edit_sniffers",
  title: "Edit sniffers",
  description: "Add a sniffer on a pin, rename or remove one, or clear their history. As the Debug toolbar and analyzer do.",
  inputSchema: s.object(
    {
      op: s.enumOf(["add", "remove", "rename", "clear_history"]),
      device: id("For add: the device"),
      pin: s.string({ description: "For add: the pin" }),
      sniffer: id("For remove and rename"),
      name: s.string({ minLength: 1, maxLength: 60, description: "For add and rename" }),
    },
    { required: ["op"] },
  ),
  effect: "edit",
  untrustedOutput: true,
});

export const logicGetTrace = defineAgentTool({
  name: "logic_get_trace",
  title: "Read the trace",
  description:
    "Read the sniffers' samples or the tick log. The samples are what the Digital Analyzer draws; the log, what each device computed. " +
    "A line that a click or the tick itself started has <CLICK> or <TICK> among its inputs; a clock is in the log at its edges.",
  inputSchema: s.object(
    { view: s.enumOf(["sniffers", "tick_log"]), limit: s.integer({ minimum: 1, maximum: 500, description: "The latest samples or ticks (default 50)" }) },
    { required: ["view"] },
  ),
  effect: "read",
  untrustedOutput: true,
});

export const logicExportTrace = defineAgentTool({
  name: "logic_export_trace",
  title: "Export the trace",
  description:
    "Export the sniffers' samples as a VCD file, as the Digital Analyzer's Download VCD does. " +
    "Returns it a page at a time; download: true saves it. GTKWave and PulseView open it; one time unit is a simulator tick.",
  inputSchema: s.object({ download: downloadArgument, ...pageArguments }),
  effect: "export",
  untrustedOutput: true,
});

export const logicRunTruthTable = defineAgentTool({
  name: "logic_run_truth_table",
  title: "Run the truth table",
  description:
    "Tabulate the circuit for every combination of its Truth Table Inputs. Read at its sniffers, as the Truth Table panel does; it resets the simulation.",
  inputSchema: s.object({}),
  effect: "edit",
  untrustedOutput: true,
});

export const logicRunSheetTest = defineAgentTool({
  name: "logic_run_sheet_test",
  title: "Run a sheet test",
  description: "Run a script of the sheet's inputs by tick and return each change on its outputs. As the Sheet Test panel does.",
  inputSchema: s.object(
    {
      rows: s.array(
        s.object(
          {
            tick: s.integer({ minimum: 0, maximum: 10_000 }),
            inputs: s.array(s.object({ label: s.string({ minLength: 1 }), value: s.boolean() }, { required: ["label", "value"] }), {
              description: "The sheet inputs set at this tick; the rest are low",
            }),
          },
          { required: ["tick", "inputs"] },
        ),
        { minItems: 1, maxItems: 500 },
      ),
    },
    { required: ["rows"] },
  ),
  effect: "edit",
  untrustedOutput: true,
});

export const logicGetWarnings = defineAgentTool({
  name: "logic_get_warnings",
  title: "Read the warnings",
  description: "Read the circuit's errors and warnings, as the Warnings panel lists them. Unconnected inputs, contention and the like.",
  inputSchema: s.object({}),
  effect: "read",
  untrustedOutput: true,
});

export const logicSetView = defineAgentTool({
  name: "logic_set_view",
  title: "Zoom and tools",
  description: "Zoom in, out, to a level or to fit; switch select and pan; highlight a pin. As the zoom and view controls do.",
  inputSchema: s.object({
    zoom: s.enumOf(["in", "out", "fit"]),
    zoomPercent: s.integer({ minimum: 10, maximum: 800 }),
    mouseMode: s.enumOf(["select", "pan"]),
    touchSelect: s.boolean({ description: "Taps add to the selection" }),
    highlight: s.object({ device: id("The device"), pin: s.string({ minLength: 1 }) }, { required: ["device", "pin"], description: "A pin to highlight; debug mode's sniffers take it" }),
  }),
  effect: "view",
  untrustedOutput: true,
});

export const LOGIC_EDIT_SPECS = [
  logicGetState,
  logicGetSchematic,
  logicListDevices,
  logicPlaceDevice,
  logicConnect,
  logicDeleteItems,
  logicMoveItems,
  logicArrange,
  logicSelect,
  logicConfigureDevice,
  logicAddDecoration,
  logicEditDecoration,
  logicUseClipboard,
  logicEditHistory,
  logicNewSchematic,
  logicOpenFile,
  logicSaveFile,
  logicSaveSchematic,
  logicRecover,
  logicExportImage,
  logicSetView,
] as const;

export const LOGIC_RUN_SPECS = [
  logicSetMode,
  logicControlRuntime,
  logicClickDevice,
  logicReadSignals,
  logicEditSniffers,
  logicGetTrace,
  logicExportTrace,
  logicRunTruthTable,
  logicRunSheetTest,
  logicGetWarnings,
] as const;

export const LOGIC_SPECS = [...LOGIC_EDIT_SPECS, ...LOGIC_RUN_SPECS] as const;

export const AGENT_SURFACES = { "/tools/logic": LOGIC_SPECS } satisfies AgentSurfaces;
