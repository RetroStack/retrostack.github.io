"use client";

import { useId, useMemo, useState, type KeyboardEvent } from "react";
import { NetName } from "@/tools/schematics/components/viewer/NetName";
import { useViewer } from "@/tools/schematics/hooks/useViewer";
import type { LoadedProject } from "@/tools/schematics/lib/viewer/loadProject";
import { netDisplayName } from "@/tools/schematics/lib/viewer/netReport";
import { buildSearchIndex, searchIndex, type SearchResult } from "@/tools/schematics/lib/viewer/netSearch";
import { isImeComposing } from "@/core/lib/utils/composition";

/**
 * Finds a net by name, a device by reference or a pin as REF:PIN, then selects it (and shows the
 * pin). A net or a part only the board has is found too, and selected on the board's side.
 */
export function SearchBox({ loaded }: { loaded: LoadedProject }) {
  const pickNet = useViewer((state) => state.pickNet);
  const pickDevice = useViewer((state) => state.pickDevice);
  const locate = useViewer((state) => state.locate);
  const devices = useViewer((state) => state.devices);
  const index = useMemo(() => buildSearchIndex(loaded, devices), [loaded, devices]);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const results = useMemo(() => searchIndex(index, query), [index, query]);
  const listId = useId();
  const expanded = open && results.length > 0;
  /** Typed, looked for and not found: said in the list's place, where the answer was expected. */
  const nothingFound = open && results.length === 0 && query.trim() !== "";

  const choose = (result: SearchResult) => {
    if (result.kind === "device") pickDevice(result.side, result.ref, "replace", "external");
    else pickNet(result.kind === "net" ? result.side : "schematic", result.net, "replace", "external");
    if (result.kind === "pin") locate({ ref: result.ref, pin: result.pin, sheet: result.sheet, symbol: result.symbol });
    setOpen(false);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    // While a word is being composed the arrows and Enter are the input method's.
    if (isImeComposing(event)) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
      if (results.length > 0) setActive((active + (event.key === "ArrowDown" ? 1 : results.length - 1)) % results.length);
    } else if (event.key === "Enter" && results[active]) {
      event.preventDefault();
      choose(results[active]);
    } else if (event.key === "Escape") {
      setOpen(false);
    }
  };

  return (
    <div className="relative w-full lg:w-auto">
      <input
        type="search"
        role="combobox"
        aria-label="Search nets, parts and pins"
        aria-expanded={expanded}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={expanded ? `${listId}-${active}` : undefined}
        placeholder="Net, part or REF:PIN"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
        className="w-full rounded border border-retro-grid bg-retro-dark px-2 py-0.5 text-xs text-text-primary placeholder:text-text-muted focus:border-retro-cyan focus:outline-none lg:w-56"
      />
      {expanded && (
        <ul id={listId} role="listbox" className="absolute right-0 top-full z-30 mt-1 max-h-80 w-80 overflow-auto rounded border border-retro-grid bg-retro-navy py-1 text-xs shadow-lg">
          {results.map((result, i) => (
            <li
              key={result.kind === "net" ? `${result.side === "board" ? "b" : "n"}${result.net}` : result.kind === "device" ? `d${result.ref}` : `p${result.ref}:${result.pin}`}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(event) => {
                // Keep the input focused until the choice is made.
                event.preventDefault();
                choose(result);
              }}
              onMouseEnter={() => setActive(i)}
              className="flex cursor-pointer items-baseline gap-2 px-2 py-0.5 text-text-secondary aria-selected:bg-retro-cyan/20 aria-selected:text-text-primary"
            >
              <span className="w-8 shrink-0 text-text-muted">{result.kind === "net" ? (result.side === "board" ? "PCB" : "Net") : result.kind === "device" ? "Part" : "Pin"}</span>
              {result.kind === "net" ? (
                <NetName name={result.name} />
              ) : result.kind === "device" ? (
                <>
                  <span className="shrink-0 font-mono">{result.ref}</span>
                  {result.value && <span className="truncate text-text-muted">{result.value}</span>}
                  {result.side === "board" && <span className="ml-auto shrink-0 text-text-muted">board only</span>}
                </>
              ) : (
                <>
                  <span className="shrink-0 font-mono">
                    {result.ref}:{result.pin}
                  </span>
                  {result.pinName && <NetName name={result.pinName} />}
                  <span className="ml-auto truncate text-text-muted">
                    <NetName name={netDisplayName(loaded, result.net)} />
                  </span>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      {nothingFound && (
        <p role="status" className="absolute right-0 top-full z-30 mt-1 w-80 rounded border border-retro-grid bg-retro-navy px-2 py-1 text-xs text-text-muted shadow-lg">
          No net, part or pin matches “{query.trim()}”
        </p>
      )}
    </div>
  );
}
