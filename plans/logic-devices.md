# Logic device registry — test plan

Read [README.md](README.md) first for the shared conventions and blockers.
The editor around these has its own plan:
[logic-simulator.md](logic-simulator.md).

## 1. What this covers

`src/tools/logic/lib/devices/` — roughly **253 device types** across 32
categories, and `/tools/logic/devices`, the showcase page that renders each one
in a runnable mini-schematic.

`src/tools/logic/lib/devices/README.md` (1,392 lines) is the device authoring
contract and is the reference for anything structural. Its stated convention:
structural changes to `DeviceDefinition` — new fields, virtual pins, config
types — **must** be mirrored there.

The `index.ts` files here are registries, not barrels: a device is registered in
exactly one place. That is a deliberate exception to the repo's no-barrel rule.

## 2. How to work on this

```bash
npx jest src/tools/logic/__tests__/device-tests.test.ts
npx jest src/tools/logic/__tests__/74xx-behaviour.test.ts
npx jest src/tools/logic/__tests__/74xx-layouts.test.ts
npm run test:devices:report                             # allowlist drift — runs in CI
npm run test:devices:allowlist                          # regenerate the allowlist
npx playwright test e2e/logic-dropdowns.spec.ts --project=chromium
```

Devices declare their own tests — truth tables and sequences — on the
definition, and `lib/testing/DeviceTestRunner.ts` runs them. **Adding a device
test means adding cases to the device, not writing a new spec.** That is the
mechanism to use.

## 3. Coverage baseline

Part of `src/tools/logic` (56.2 % overall). `src/tools/logic/lib` is at
**79.3 % across 282 files with none at zero**, and most of those files are
devices.

The device half of the suite: **645 tests and 384 snapshots** across four
files — `device-tests.test.ts` (runs every device's declared cases),
`74xx-behaviour.test.ts`, `74xx-layouts.test.ts` (both snapshot pins),
`device-test-report.test.ts` (allowlist classification).

Current result: **253 devices with tests — 243 pass, 10 fail.**

## 4. Feature inventory

### Registry — base categories (61 devices)

| Category | Count | Devices |
|---|---|---|
| `gates` | 8 | AND, OR, NAND, NOR, XOR, XNOR, AOI, OAI |
| `buffers` | 5 | BUFFER, INVERTER, TRI_STATE_BUFFER, TRI_STATE_INVERTER, BUS_DRIVER |
| `flip-flops` | 5 | RS_LATCH, D_FLIP_FLOP, JK_FLIP_FLOP, T_FLIP_FLOP, GATED_D_LATCH |
| `generators` | 5 | FREE_CLOCK, GATED_CLOCK, FREE_RANDOM, GATED_RANDOM, TRUTH_TABLE_INPUT |
| `indicators` | 4 | LAMP, LED, VALUE_DISPLAY, SEVEN_SEGMENT_DISPLAY |
| `passive` | 4 | PULL_UP_RESISTOR, PULL_DOWN_RESISTOR, DIODE, REFERENCE_POINT |
| `switches` | 4 | PUSH_BUTTON, SPST_SWITCH, SPDT_SWITCH, DIP_SWITCH |
| `memory` | 4 | RAM, ROM, FIFO, STACK |
| `sources` | 3 | VCC, GND, VALUE_TOGGLE |
| `mux` | 3 | MUX_2TO1, MUX_NTO1, DEMUX_1TON |
| `sheet` | 3 | SHEET_INPUT, SHEET_OUTPUT, SCHEMATIC |
| `encoders` | 3 | DECODER, PRIORITY_ENCODER, BCD_TO_7SEG |
| `arithmetic` | 3 | HALF_ADDER, FULL_ADDER, COMPARATOR |
| `bus` | 2 | BUS_MAKER, BUS_SPLITTER |
| `debug` | 2 | CONSTANT, BREAKPOINT |
| `counters` / `registers` / `timing` | 1 each | COUNTER, SHIFT_REGISTER, EDGE_DETECTOR |

### Registry — 74xx series (192 devices)

| Sub-registry | Count |
|---|---|
| `gates` | 39 |
| `registers` | 24 |
| `arithmetic` | 20 |
| `counters` | 20 |
| `buffers` | 19 |
| `encoders` | 17 |
| `mux` | 15 |
| `latches` | 12 |
| `flip-flops` | 11 |
| `special` | 8 |
| `memory` | 7 |

All share `ttl: true` (floating inputs read HIGH), `fanout: 10`, and one
`DipPinTable` → `dipLayout` → `DipPackage` rendering path.

Note: the taxonomy declares 32 categories, but `displays` and `inputs`
currently carry **no devices**. A test asserting every declared category is
non-empty — or that the two known-empty ones stay deliberately empty — would
stop that drifting silently.

### Device capability surface

| Capability | Covered? |
|---|---|
| Config field types: string, number, integer, boolean, percentage, ref, string-array, readonly | partial |
| Dependent config updates via `onConfigChange` | `config-carry-through` 3 |
| Pin directions: input / output / bidirectional | covered |
| Pin options: inverted bubble, open-collector, per-pin user toggles | partial |
| Batch pin configuration with tri-state "mixed" values | **none** |
| Device roles (`net-label`, sheet ports) — runtime dispatches on role, never registry key | `device-roles` 4 |
| Variable-input devices, `inputCount` 2–8 | partial |
| Interactive devices (`<CLICK:clickId>` pseudo-input) | partial |
| Multi-driver resolution | covered — 9 |
| Fanout warnings | covered — 4 |
| Bus pins, width, mixed-bus colour, width validation | partial |
| Reference points — named distribution without wires | partial |
| Sheet hierarchy / `SCHEMATIC` embedding | covered — 9 |
| DIP packaging and layout | covered — 8 + 5 + snapshots |
| Layout cache | covered — 10 |
| ~247 showcase schematics | `showcase-schematics` 4 |
| Catalog deep links (`?device=`) | `catalog-deep-links` 1 |

## 5. Gaps by layer

### Unit

**The ten failing devices.** This is the actionable list, and `it.failing` plus
the CI drift gate makes each one a real task: fixing a device turns its entry
red until it is removed from the allowlist.

| Device | Failing cases |
|---|---|
| `74LS15` | 3 of 3 |
| `74LS280` | 4 of 4 |
| `EDGE_DETECTOR` | 3 of 4 |
| `74LS636` | 2 of 3 |
| `BREAKPOINT` | 1 of 2 |
| `74LS165` | 1 of 2 |
| `74LS197` | 1 of 3 |
| `74LS167` | 1 of 3 |
| `74LS198` | 1 of 4 |
| `74LS148` | 1 of 4 |

`74LS15` and `74LS280` fail every case, so both are wholly broken rather than
edge-case wrong — start there.

**Devices with no declared tests.** 253 devices have tests; the registry holds
roughly the same number, so coverage is near-total — but confirm the exact
count and close any gap. A device with no cases passes silently.

**Batch pin configuration** with tri-state "mixed" values across a
multi-selection is a documented capability with no test.

**Category completeness.** Assert that every category in the taxonomy either
has devices or is deliberately empty.

**Showcase schematics.** ~247 declared, 4 tests. Every showcase should at least
load, run a tick, and produce no diagnostics — a loop over the registry, not
247 hand-written tests.

### End-to-end

`e2e/logic-end-to-end.spec.ts` walks 200+ devices already, with
`test.setTimeout(300_000)`. The showcase picker is covered by
`e2e/logic-dropdowns.spec.ts`. What is missing is the **catalog deep link**
(`?device=74LS00`) validated against the list, and the
"View in Component Catalog →" cross-link into `/resources/components`.

### Visual

One showcase baseline in `visual-logic.spec.ts`. Per-device baselines would be
253 × 11 projects — do not. If anything, one baseline per *category* rendering
a representative device.

## 6. Blockers

**The allowlist is a live CI gate**, in both directions.
`npm run test:devices:report` fails on drift: a device failing that is not
allowlisted, *or* an allowlisted device that now passes. So fixing one without
regenerating the allowlist breaks the build. The sequence is: fix the device,
run `npm run test:devices:allowlist`, commit both.

`src/tools/logic/__tests__/known-failing-devices.ts` is generated — do not
hand-edit it.

Repo-wide blockers in [README.md](README.md) apply.

## 7. Known defects worth a regression test

The ten allowlisted devices above are the defect list, already pinned by
`it.failing`. That is the right mechanism and needs no addition — only the
fixes.

## 8. Done when

- [ ] `74LS15` and `74LS280` — the two wholly broken devices — pass, with the
      allowlist regenerated.
- [ ] The allowlist is shorter than ten entries and
      `npm run test:devices:report` reports no drift.
- [ ] Every device in the registry is confirmed to declare at least one test
      case.
- [ ] Every showcase schematic is asserted to load and tick cleanly.
- [ ] Category completeness is asserted.
- [ ] Batch pin configuration is covered.
- [ ] `npm run typecheck && npm run lint` clean.
