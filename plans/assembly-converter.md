# Assembly Converter — test plan

Read [README.md](README.md) first for the shared conventions and blockers.
Lives in the Assembly IDE's tree; see [assembly-ide.md](assembly-ide.md).

## 1. What this covers

`/tools/assembly-converter` — convert assembly source between CPU syntax
conventions. View at `src/tools/ide/views/assembly-converter/Page.tsx` (402
lines); conversion in `src/tools/ide/lib/core/converter/converter.ts`; syntax
detection in `lib/core/assembler/syntax/detect.ts`.

**Cross-CPU conversion is limited to `{z80, i8080, i8085}`** plus same-CPU
re-formatting. Anything else errors with "incompatible instruction sets" — the
6502 and 6800 families cannot convert to or from anything but themselves.

## 2. How to work on this

```bash
npx jest src/tools/ide/__tests__/converter.test.ts \
  src/tools/ide/__tests__/converter-validation.test.ts \
  src/tools/ide/__tests__/detect.test.ts
npx jest src/tools/ide/__tests__/dom/converter-loop.test.tsx
npx playwright test e2e/converter-dropdowns.spec.ts --project=chromium
```

## 3. Coverage baseline

Part of `src/tools/ide` (59.4 %). Unit tests: `converter` 28,
`converter-validation` 11, `detect` 6, `converter-loop` 3 (dom) — **48 tests**
for 13 syntax variants. The view is one of the 15 at zero under
`src/tools/ide/views`; `converter-store` sits inside `store/` at 61.3 %.

## 4. Feature inventory

| Feature | Where | Layer | Covered? |
|---|---|---|---|
| Same-CPU syntax re-formatting | `lib/core/converter/converter.ts` | unit | covered |
| Cross-CPU within {z80, i8080, i8085} | same | unit | partial |
| Refusal outside that set, with a clear message | same, line ~70 | unit | partial |
| Hex/binary literal reformatting (prefix vs suffix) | each `syntax.ts` | unit | partial |
| Indirect syntax `parens` vs `brackets` | same | unit | partial |
| Comment prefix translation | same | unit | partial |
| Directive prefix translation | same | unit | partial |
| Mnemonic mapping | same | unit | partial |
| Auto-detect variant + confidence % | `syntax/detect.ts` | unit | covered — 6 |
| Auto-detect on paste | `views/assembly-converter/Page.tsx` | unit | **none** |
| Debounced auto-convert (300 ms) | same | unit | **none** |
| Swap direction (⇄) | `store/converter-store.ts` | unit | partial |
| Incompatible targets shown but disabled | view | e2e | covered |
| 4 built-in examples | view | e2e | covered |
| Source pane Clear, output pane Copy | view | unit | **none** |
| Status bar: detected variant, confidence, node count, warnings | view | unit | **none** |

### The 13 syntax variants

| CPU | Variants |
|---|---|
| Z80 (6) | Zilog, Modern, EDTASM, TDL, SjASMPlus, TASM |
| 6502/6510 (4) | Standard, CA65, DASM, Merlin |
| 6800 (2) | Motorola, Motorola AS |
| 8080/8085 (1) | Intel |

## 5. Gaps by layer

### Unit

**A conversion matrix.** Six Z80 variants means 30 ordered pairs, and the
cross-CPU set adds more. A table-driven test converting a reference program
through every legal pair — and asserting each illegal pair is refused — would
turn 48 scattered tests into a genuine contract. The reference program should
exercise each thing that varies: hex literals, indirection, comments,
directives and a mnemonic that differs between variants.

**Round-trip identity.** Converting A → B → A should return the original for
variant pairs that are lossless. Where it is not lossless, the test documents
why.

**The refusal path.** Every pair outside `{z80, i8080, i8085}` must error
rather than produce plausible-looking wrong output — the worst failure mode
this tool has.

**Detection confidence.** Six tests for a scoring function used to
auto-populate a dropdown. Ambiguous input (valid in two variants) is the
interesting case and is untested.

### End-to-end

Covered for dropdowns and examples. Missing: paste-triggered auto-detect, the
debounced auto-convert actually firing, and the swap button preserving content.

### Visual

One baseline inside `visual-ide.spec.ts`. Adequate for a two-pane tool.

## 6. Blockers

None. Repo-wide blockers in [README.md](README.md) apply.

## 7. Known defects worth a regression test

The cross-CPU restriction is a documented limitation, not a bug, but it is
invisible in the UI until you try — targets are shown and disabled. Worth a
test that the disabled set matches the converter's actual capability, so the
two cannot drift.

## 8. Done when

- [ ] A table-driven matrix covers every legal variant pair and every illegal one.
- [ ] Lossless pairs are asserted to round-trip.
- [ ] Ambiguous detection input is covered.
- [ ] The disabled-target set is asserted against the converter's capability.
- [ ] The view file is no longer at 0 %.
- [ ] `npm run typecheck && npm run lint` clean.
