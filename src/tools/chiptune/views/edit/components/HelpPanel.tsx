"use client";

import { useMemo, useState } from "react";

import { Modal, ModalContent, ModalHeader } from "@/core/components/Modal";
import { TabbedPanel } from "@/core/components/TabbedPanel";
import { GLOSSARY, searchGlossary, type GlossaryEntry } from "@/tools/chiptune/lib/help/glossary";
import { forPlatform, SHORTCUT_GROUPS } from "@/tools/chiptune/lib/help/shortcuts";

export interface HelpPanelProps {
  isOpen: boolean;
  onClose: () => void;
  /** Injected so the test does not have to fake a user agent. */
  isMac?: boolean;
}

/**
 * The glossary and the shortcut list.
 *
 * The brief asked for a tool that is easy for someone who does not read music
 * and still fully featured, and the honest way to keep both is to use the real
 * words and explain them. Renaming ADSR to "sound shape" is easier for ten
 * minutes and then leaves you unable to read anything else ever written about
 * chip music.
 */
export function HelpPanel({ isOpen, onClose, isMac }: HelpPanelProps) {
  const onMac =
    isMac ?? (typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent));

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="xl" maxHeight="80vh">
      <ModalHeader onClose={onClose} showCloseButton>
        Help
      </ModalHeader>
      <ModalContent>
        <TabbedPanel
          tabs={[
            { id: "glossary", label: "What the words mean", content: <Glossary /> },
            { id: "shortcuts", label: "Keyboard", content: <Shortcuts isMac={onMac} /> },
          ]}
          defaultTab="glossary"
        />
      </ModalContent>
    </Modal>
  );
}

function Glossary() {
  const [query, setQuery] = useState("");
  const matches = useMemo(() => new Set(searchGlossary(query).map((entry) => entry.term)), [query]);
  const searching = query.trim().length > 0;

  return (
    <div className="flex flex-col gap-3 max-h-[26rem] overflow-y-auto">
      <input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search for a word…"
        aria-label="Search the glossary"
        className="w-full px-3 py-2 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white placeholder-gray-400 focus:outline-none focus:border-retro-cyan transition-colors"
      />

      {searching && matches.size === 0 && (
        <p className="py-6 text-center text-sm text-gray-400">Nothing here matches “{query}”.</p>
      )}

      {GLOSSARY.map((section) => {
        const entries = section.entries.filter((entry) => matches.has(entry.term));
        if (entries.length === 0) return null;

        return (
          <section key={section.id}>
            <h3 className="text-sm font-medium text-retro-cyan">{section.title}</h3>
            {!searching && <p className="text-[10px] text-gray-400 mb-2">{section.blurb}</p>}

            <dl className="flex flex-col gap-2 mt-2">
              {entries.map((entry) => (
                <Entry key={entry.term} entry={entry} />
              ))}
            </dl>
          </section>
        );
      })}
    </div>
  );
}

function Entry({ entry }: { entry: GlossaryEntry }) {
  return (
    <div className="rounded border border-retro-grid/30 bg-retro-navy/30 p-3">
      <dt className="text-xs font-semibold text-gray-200">{entry.term}</dt>
      <dd className="mt-1 text-xs text-gray-400">
        {entry.definition}
        <span className="mt-1 block text-[10px] text-gray-500">Where: {entry.where}</span>
        {entry.see && entry.see.length > 0 && (
          <span className="mt-0.5 block text-[10px] text-gray-500">See also: {entry.see.join(", ")}</span>
        )}
      </dd>
    </div>
  );
}

function Shortcuts({ isMac }: { isMac: boolean }) {
  return (
    <div className="flex flex-col gap-4 max-h-[26rem] overflow-y-auto">
      {SHORTCUT_GROUPS.map((group) => (
        <section key={group.id}>
          <h3 className="text-sm font-medium text-retro-cyan mb-2">{group.title}</h3>
          <table className="w-full text-xs">
            <tbody>
              {group.shortcuts.map((shortcut) => (
                <tr key={shortcut.keys} className="border-b border-retro-grid/20 last:border-0">
                  <td className="py-1.5 pr-3 w-40 align-top">
                    <kbd className="rounded bg-retro-dark px-1.5 py-0.5 font-mono text-[10px] text-retro-cyan">
                      {forPlatform(shortcut.keys, isMac)}
                    </kbd>
                  </td>
                  <td className="py-1.5 text-gray-300 align-top">
                    {shortcut.action}
                    {shortcut.note && <span className="block text-[10px] text-gray-500">{shortcut.note}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
    </div>
  );
}
