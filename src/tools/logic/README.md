# Logic Simulator

Digital logic schematic editor and simulator, imported from the standalone WebGAL app.
Served at `/tools/logic` (the editor, opened on a blank sheet) and
`/tools/logic/devices` (the device showcase: every device with a runnable schematic).

## Layout

- `lib/` — the headless runtime: `LogicRuntime`, `types.ts`, `SchematicContext` (eight
  context slices), the schematic parser and saved-file format, wire/junction/decoration
  utilities, SVG export and diagnostics
- `lib/devices/` — the device library (gates, flip-flops, memory, displays, the 74xx
  series, …); see [`lib/devices/README.md`](lib/devices/README.md) for the device
  authoring guide
- `lib/testing/` — the device self-test runner, the allowlist report and the allowlist
  itself, `known-failing-devices.ts`
- `components/` — canvas, toolbars, panels, property panel, decorations, interaction layer
- `hooks/` — editor state hooks (`useSchematicState` and the hooks extracted from it)
  A drag belongs to the item under the pointer (`useDeviceDrag`, `useDecorationDrag`);
  what else is selected goes as far with it (`useDragCompanions` over
  `lib/drag-companions.ts`), and a wire between two devices that both move is moved whole
  A plain click on a member of a group selects the whole group (`groupItems`), so it moves,
  aligns, duplicates and deletes as one; with Shift or Ctrl the click is for the one item
  Every compute of a device goes through `LogicRuntime.computeAndEnqueue`, which writes
  its line to the Tick Log (Debug) and queues its results. A line that a click or the tick
  itself started has `<CLICK>` or `<TICK>` among its inputs. A tick-driven device's compute
  on every tick has a line only where it changes an output: a clock's edges
- `lib/snapshot-values.ts` — Invalid on its way into a snapshot and out of it. It is
  `undefined`, which JSON drops, so a snapshot writes it as a word. With it, `sub-sheet.ts`
  keeps the state of the circuit inside a sheet (`sheetStateOf`, `withSheetState`), which
  the Schematic device hands to a snapshot through `getSnapshotState` and takes back at its
  first compute. Only state is taken from the file, for devices the sheet's own text has
  `sheetProblem` in the same file is the one answer to why a Schematic device has no
  circuit to run: its sheet's text cannot be read, or reads and cannot be built. The device
  (ERR, with the reason as its title), the panel's Sub-Sheet row and `logic_configure_device`
  (`problem`) all ask it. The build is tried once for a text; a reason is one line of at
  most 200 characters, since it names what a file wrote
- `lib/port-labels.ts` — a Truth Table Input's letter and a Sheet Input's or Sheet Output's
  label are the sheet's own: each names a column of the truth table or the sheet test, and
  a pin of the sheet as a device. One placed, pasted or duplicated beside another is given
  the first free (B after A; IN2 after IN; D8 after D7). A truth table of inputs that share
  a letter is refused (`truthTableProblem`), and validation warns of sheet ports that share
  a label (`DUPLICATE_PORT_LABEL`)
- `lib/storage/keys.ts` — the one thing the editor keeps in the browser: the recovery copy
  of a sheet with unsaved work (`useSchematicAutoSave`, over core `useAutoSaveBase`). The
  editor only: a showcase demo has none. The next visit opens on the question, and a
  recovered sheet is unsaved work that Undo takes back
- The sheet's file in Files — `components/SchematicFileStrip.tsx` over
  `hooks/useSchematicDocumentFile.ts` (core `useVfsDocument` and `DocumentFileBar`). The
  editor only. Open goes through the same reader as a file from this computer, Save writes
  a circuit. The file is the sheet's only until another document is put on the sheet, which
  the sheet counts (`documentsReplaced`), so New and a file from this computer need not be
  told. A snapshot is opened but never taken as the sheet's file: Save would write a
  circuit over the state it holds. The toolbar's Open, Save and Save Snapshot stay as they
  were, for files on this computer
- `views/` — the two pages above
- `__tests__/` beside each of those — the Jest suites, next to what they test

## Conventions carried over from WebGAL

- The `index.ts` files under `lib/devices/` are object-literal registries (`DEVICE_INDEX`
  and the per-category maps it aggregates), not re-export barrels; they are the one place
  a device is registered.
- The contract a device meets (`DeviceDefinition`, `DeviceComponentProps`, the config
  metadata and layout types) is `lib/devices/device-definition.ts`. Types are imported from
  there and the registry from `lib/devices/index`, so `lib/types.ts` does not import the
  module that imports every device.
- `lib/utils.ts` holds general utilities intended for device implementations and is kept
  even while its usage is low.
- Devices with `isBasic: true` appear in the catalog's "Simple" mode; advanced devices only
  show when "Advanced" mode is enabled. Mark fundamental devices (gates, flip-flops, basic
  I/O) as basic.
- 74xx DIP devices declare their pins once as a `DipPinTable` and render with `DipPackage`
  (`lib/devices/shared/DipPackage.tsx`); `getLayout` returns `dipLayout(table)`.
- Structural changes to the device system (new `DeviceDefinition` fields, virtual pins,
  config types) must be reflected in `lib/devices/README.md`.

## Device self-tests

`known-failing-devices.ts` is a generated burn-down of devices whose own declared test
cases do not pass; the suite asserts they fail via `it.failing`, so fixing one turns its
entry red until it is removed.

```bash
npm run test:devices            # the simulator's Jest suites
npm run test:devices:report     # report; exits 1 on allowlist drift (CI runs this)
npm run test:devices:allowlist  # regenerate known-failing-devices.ts
```
