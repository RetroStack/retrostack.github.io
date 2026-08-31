# Disk Converter — test plan

Read [README.md](README.md) first for the shared conventions and blockers.
Lives in the Assembly IDE's tree; see [assembly-ide.md](assembly-ide.md).

## 1. What this covers

`/tools/disk-converter` — convert TRS-80 floppy disk images between three
formats. View at `src/tools/ide/views/disk-converter/Page.tsx` (148 lines);
conversion in `src/tools/ide/lib/disk-converter/convert.ts`; format registry
and detection in `src/tools/ide/lib/core/emulator/disk/`.

The smallest of the four IDE satellites.

## 2. How to work on this

```bash
npx jest src/tools/ide/__tests__/disk-formats.test.ts
npx playwright test e2e/visual-ide.spec.ts --project=chromium   # includes this tool
```

## 3. Coverage baseline

Part of `src/tools/ide` (59.4 %). **7 unit tests** in `disk-formats.test.ts`
for three formats, a priority-ordered detection registry and two controllers.
The view is one of the 15 files at zero under `src/tools/ide/views`.

## 4. Feature inventory

| Feature | Where | Layer | Covered? |
|---|---|---|---|
| JV1 (simple) parse + write | `lib/core/emulator/disk/` | unit | partial |
| JV3 (flexible) parse + write | same | unit | partial |
| DMK (raw track) parse + write | same | unit | partial |
| Priority-ordered auto-detection | `disk-format-registry.ts`, `detect.ts` | unit | partial |
| Non-disk files rejected with a reason | `convert.ts` | unit | **none** — but this is the behaviour that matters most |
| WD1771 controller (single density) | `components/trs80/disk/` | unit | via emulator tests |
| WD1793 controller (double density) | same | unit | via emulator tests |
| Drop zone | `views/disk-converter/components/DropZone.tsx` | unit | **none** |
| File info: format, size, tracks, sectors-per-track | `views/disk-converter/Page.tsx` | unit | **none** |
| Convert button per non-source format, immediate download | same | unit + e2e | **none** |
| Clear | same | unit | **none** |
| Supported-formats reference | same | unit | **none** |
| Blank disk creation (format + track count) | `FloppyDrivePanel.tsx` | unit | **none** — shares the format code |

## 5. Gaps by layer

### Unit

**Round-trip each format.** Three formats, seven tests. JV1 → JV3 → JV1 and
each other pairing should preserve sector data. This is the whole point of the
tool and is the obvious property to assert.

**Rejection of non-disk input.** The code deliberately refuses rather than
parsing garbage into a fake zero-track disk — a good decision with no test.

**Detection priority.** The registry is priority-ordered, which means an image
that could plausibly match two formats has a defined answer. Untested.

**Blank disk creation** shares the format writers and is reachable from the
IDE's floppy panel; a created blank disk should parse cleanly in each format.

### End-to-end

No dedicated spec. A short new `e2e/disk-converter.spec.ts` — drop a synthesised
JV1, assert the info panel, convert to JV3 and DMK — would cover the tool.

### Visual

One baseline inside `visual-ide.spec.ts`, in the empty state. A loaded state
would be more useful.

## 6. Blockers

Fixture images. As with the tape converter, synthesise them with the writers
rather than shipping real disk images.

Repo-wide blockers in [README.md](README.md) apply.

## 7. Known defects worth a regression test

None recorded. The refusal-to-parse-garbage behaviour is the one thing most
likely to regress silently, since a broken parser that returns an empty disk
looks identical to an empty disk.

## 8. Done when

- [ ] All three formats round-trip through each other pairing.
- [ ] Non-disk input is asserted to be refused with a reason.
- [ ] Detection priority is pinned.
- [ ] Blank-disk creation produces a parseable image in each format.
- [ ] `e2e/disk-converter.spec.ts` (new) exists.
- [ ] `npm run typecheck && npm run lint` clean.
