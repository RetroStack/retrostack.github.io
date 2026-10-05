/**
 * The Logic Simulator's agent tools.
 *
 * The schematic is the document. Edits to it land on the undo stack, so
 * placing, wiring, moving and deleting are edits. What undo cannot bring
 * back is the schematic replaced by New or Open, which has no saved copy.
 *
 * Devices, wires, junctions and decorations are named by the ids the
 * editor gives them (D1, W3, J2, R4); `logic_get_schematic` lists them.
 *
 * @module tools/logic/lib/agent/logic/specs
 */

import type { AgentSurfaces } from "@/core/agent/lib/coverage";
import { downloadArgument, fileArgument, pageArguments } from "@/core/agent/lib/files";
import { s } from "@/core/agent/lib/schema";
import { defineAgentTool } from "@/core/agent/lib/types";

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
  s.array(s.object({ key: s.string({ minLength: 1 }), value: s.string({ description: "true or false, a number, or text" }) }, { required: ["key", "value"] }), {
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

// --- The schematic -----------------------------------------------------------

export const logicGetState = defineAgentTool({
  name: "logic_get_state",
  title: "Read the simulator's state",
  description:
    "Read the simulator's state: mode, counts, selection, the clock and queue, undo, and any notice. Start here; logic_get_schematic lists what is on the sheet.",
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
    "Look up the device catalogue by category or search, or one device type's pins and config. Basic devices only unless advanced is true.",
  inputSchema: s.object({
    type: s.string({ minLength: 1, description: "A device type, such as AND or 74LS00: its pins and config" }),
    category: s.string({ description: "Only this category, such as gates" }),
    search: s.string({ description: "Text in the name, type or description" }),
    advanced: s.boolean({ description: "Include the advanced devices, as the catalogue's toggle does" }),
  }),
  effect: "read",
});

export const logicPlaceDevice = defineAgentTool({
  name: "logic_place_device",
  title: "Place a device",
  description: "Place a device on the sheet, as picking it from the catalogue and clicking does. Returns its id.",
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
});

export const logicConnect = defineAgentTool({
  name: "logic_connect",
  title: "Draw a wire",
  description: "Draw a wire between two pins, a pin and a junction, or onto a wire, as clicking them does. Returns its id.",
  inputSchema: s.object({ from: wireEnd("Where the wire starts"), to: wireEnd("Where it ends") }, { required: ["from", "to"] }),
  effect: "edit",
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
  description: "Move devices and decorations by an offset, as dragging does; wires follow their devices.",
  inputSchema: s.object({ ids: ids("What to move"), dx: coordinate("Right by"), dy: coordinate("Down by") }, { required: ["ids", "dx", "dy"] }),
  effect: "edit",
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
});

export const logicSelect = defineAgentTool({
  name: "logic_select",
  title: "Select items",
  description: "Select items by id, or clear the selection. As clicking does; the Properties panel shows the selection.",
  inputSchema: s.object({ ids: s.array(id("An id"), { maxItems: 500, description: "What to select; empty clears" }) }, { required: ["ids"] }),
  effect: "view",
});

export const logicConfigureDevice = defineAgentTool({
  name: "logic_configure_device",
  title: "Configure a device",
  description: "Set a device's config and its pins' options, as the Properties panel does. Pin options are inverted, openCollector and terminated.",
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
});

export const logicEditDecoration = defineAgentTool({
  name: "logic_edit_decoration",
  title: "Change a decoration",
  description: "Change a decoration's style, text or font, or add or remove a bezier's points, as its Properties do.",
  inputSchema: s.object(
    {
      id: id("The decoration"),
      style,
      text: s.string({ maxLength: 2000 }),
      fontSize: s.number({ minimum: 4, maximum: 400 }),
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
});

export const logicEditHistory = defineAgentTool({
  name: "logic_edit_history",
  title: "Undo or redo",
  description: "Undo or redo the last change to the schematic, as Ctrl+Z and Ctrl+Y do.",
  inputSchema: s.object({ op: s.enumOf(["undo", "redo"]) }, { required: ["op"] }),
  effect: "edit",
});

export const logicNewSchematic = defineAgentTool({
  name: "logic_new_schematic",
  title: "Start a new schematic",
  description: "Clear the sheet for a new schematic, as New does. Asks first when the sheet has anything on it.",
  inputSchema: s.object({}),
  effect: "destructive",
  confirm: () => ({ title: "Start a new schematic?", message: "Everything on the sheet is cleared. Save it first to keep it.", confirmLabel: "Clear" }),
});

export const logicOpenFile = defineAgentTool({
  name: "logic_open_file",
  title: "Open a schematic",
  description: "Open a saved schematic or snapshot, as Open does; it replaces the sheet. Asks first when the sheet has anything on it.",
  inputSchema: s.object({ file: fileArgument("A schematic as Save writes it (.json)") }, { required: ["file"] }),
  effect: "destructive",
  confirm: () => ({ title: "Open a schematic?", message: "It replaces everything on the sheet. Save it first to keep it.", confirmLabel: "Open" }),
  untrustedOutput: true,
});

export const logicSaveFile = defineAgentTool({
  name: "logic_save_file",
  title: "Save the schematic",
  description: "Save the schematic as Save does: the circuit, or a snapshot with every device's state. Returns it a page at a time; download: true saves it.",
  inputSchema: s.object({ kind: s.enumOf(["circuit", "snapshot"]), download: downloadArgument, ...pageArguments }),
  effect: "export",
  untrustedOutput: true,
});

export const logicExportImage = defineAgentTool({
  name: "logic_export_image",
  title: "Export an image",
  description: "Export the schematic as PNG, SVG or PDF, as the Export dialog does. download: true saves it.",
  inputSchema: s.object(
    {
      format: s.enumOf(["png", "svg", "pdf"]),
      padding: s.number({ minimum: 0, maximum: 500, description: "Space around the drawing (default 20)" }),
      scale: s.number({ minimum: 0.5, maximum: 8, description: "PNG: pixels per unit (default 2)" }),
      pageSize: s.enumOf(["a4", "letter", "custom"], { description: "PDF: the page (default a4)" }),
      pixelsPerMm: s.number({ minimum: 0.5, maximum: 50, description: "PDF: units per millimetre (default 3.78)" }),
      download: downloadArgument,
    },
    { required: ["format"] },
  ),
  effect: "export",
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
  logicExportImage,
  logicSetView,
] as const;

export const LOGIC_SPECS = LOGIC_EDIT_SPECS;

export const AGENT_SURFACES = { "/tools/logic": LOGIC_SPECS } satisfies AgentSurfaces;
