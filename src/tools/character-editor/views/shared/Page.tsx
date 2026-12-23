"use client";

/**
 * Character ROM Editor - Shared view
 *
 * Decodes a character set from the URL hash and offers to import it.
 *
 * @module tools/character-editor/views/shared/Page
 */
import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/core/components/Button";
import { useToast } from "@/core/components/toast/useToast";
import { PageLayout } from "@/layout/PageLayout";
import { CharacterPreviewGrid } from "@/tools/character-editor/components/character/CharacterPreviewGrid";
import { decodeCharacterSet, getHashFromUrl } from "@/tools/character-editor/lib/storage/sharing";
import { useCharacterLibrary } from "@/tools/character-editor/hooks/useCharacterLibrary";
import { buildSharedSet, type SharedSet } from "@/tools/character-editor/lib/library/newSets";
import { editHref, saveUnderFreeName } from "@/tools/character-editor/lib/library/setActions";
import { useSharedAgentTools } from "@/tools/character-editor/views/shared/useSharedAgentTools";

/**
 * A character set someone shared by link: a preview, and Save to Library.
 */
export function Page() {
  const router = useRouter();
  const toast = useToast();
  const { save, nameExists } = useCharacterLibrary();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [decodedSet, setDecodedSet] = useState<SharedSet | null>(null);
  const [importing, setImporting] = useState(false);
  // A save that failed. Not `error`, which is for a link that cannot be read: the set is on the page.
  const [importError, setImportError] = useState<string | null>(null);
  const [importName, setImportName] = useState("");

  /** Saves the link's set under `name` and says so. The button and the agent's tool both save through here. */
  const saveShared = useCallback(
    async (shared: SharedSet, name: string) => {
      const saved = await saveUnderFreeName({ save, nameExists }, buildSharedSet(shared, name));
      toast.success("Saved to library");
      return saved;
    },
    [save, nameExists, toast],
  );

  useSharedAgentTools({ loading, error, shared: decodedSet, importName, saveShared, push: router.push });

  // Decode the shared character set from URL hash
  useEffect(() => {
    const hash = getHashFromUrl();

    if (!hash) {
      setError("No shared character set found in the URL");
      setLoading(false);
      return;
    }

    try {
      const decoded = decodeCharacterSet(hash);
      setDecodedSet(decoded);
      setImportName(decoded.name);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to decode shared character set");
    } finally {
      setLoading(false);
    }
  }, []);

  // Handle import
  const handleImport = useCallback(async () => {
    if (!decodedSet) return;

    setImporting(true);
    setImportError(null);
    try {
      const saved = await saveShared(decodedSet, importName);
      router.push(editHref(saved.id));
    } catch (e) {
      // The preview stays: the set loaded, and the save can be tried again.
      const message = e instanceof Error ? e.message : "The character set could not be saved.";
      setImportError(message);
      toast.error(message);
    } finally {
      setImporting(false);
    }
  }, [decodedSet, importName, saveShared, router, toast]);

  const layout = (content: React.ReactNode) => (
    <PageLayout
      title="Shared Character Set"
      titleColor="amber"
      description="Preview this character set and save it to your library"
      backUrl="/tools/character-rom-editor"
      backText="Back to Library"
    >
      {content}
    </PageLayout>
  );

  if (loading) {
    return layout(
      <div className="flex flex-col items-center gap-4 py-16">
        <div className="w-12 h-12 border-2 border-retro-cyan border-t-transparent rounded-full animate-spin" />
        <span className="text-sm text-gray-400">Loading shared character set...</span>
      </div>,
    );
  }

  // A link that cannot be read
  if (error || !decodedSet) {
    return layout(
      <div className="card-retro p-6 text-center max-w-xl">
        <p className="text-sm text-red-400 mb-4">{error || "Invalid share link"}</p>
        <Button href="/tools/character-rom-editor" variant="cyan">
          Go to Library
        </Button>
      </div>,
    );
  }

  return layout(
    <>
      <div className="max-w-2xl">
        {/* Character set card */}
        <div className="bg-retro-navy border border-retro-grid/50 rounded-lg overflow-hidden">
          {/* Preview header */}
          <div className="p-4 border-b border-retro-grid/30">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded bg-retro-cyan/10 flex items-center justify-center">
                <svg className="w-6 h-6 text-retro-cyan" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z"
                  />
                </svg>
              </div>
              <div className="flex-1 min-w-0">
                <h2 className="text-lg text-white font-medium truncate">{decodedSet.name}</h2>
                <p className="text-sm text-gray-400">
                  {decodedSet.characters.length} characters | {decodedSet.config.width}x{decodedSet.config.height} px
                </p>
              </div>
            </div>
            {decodedSet.description && <p className="text-sm text-gray-400 mt-3">{decodedSet.description}</p>}
          </div>

          {/* Character preview */}
          <div className="p-4 bg-retro-dark/30">
            <h3 className="text-xs text-gray-400 uppercase tracking-wide mb-3">Preview</h3>
            <div className="bg-retro-dark rounded border border-retro-grid/30 p-3 overflow-auto">
              <CharacterPreviewGrid
                characters={decodedSet.characters}
                config={decodedSet.config}
                maxCharacters={128}
                smallScale={2}
                foregroundColor="#00ffc8"
                backgroundColor="#000000"
              />
              {decodedSet.characters.length > 128 && (
                <p className="text-xs text-gray-400 mt-2 text-center">
                  +{decodedSet.characters.length - 128} more characters
                </p>
              )}
            </div>
          </div>

          {/* Import form */}
          <div className="p-4 border-t border-retro-grid/30">
            <div className="mb-4">
              <label className="block text-xs text-gray-400 mb-1">Save as</label>
              <input
                type="text"
                value={importName}
                onChange={(e) => setImportName(e.target.value)}
                placeholder="Character set name"
                className="w-full px-3 py-2 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white placeholder-gray-400 focus:outline-none focus:border-retro-cyan"
              />
            </div>
            <div className="flex gap-2">
              <Button onClick={handleImport} disabled={importing} variant="cyan" className="flex-1">
                {importing ? "Saving..." : "Save to Library"}
              </Button>
              <Link href="/tools/character-rom-editor">
                <Button variant="ghost">Cancel</Button>
              </Link>
            </div>
            {importError && (
              <p role="alert" className="mt-3 text-sm text-red-400">
                {importError}
              </p>
            )}
          </div>
        </div>

        {/* Info box */}
        <div className="mt-6 p-4 bg-retro-dark/30 rounded border border-retro-grid/20">
          <h3 className="text-xs font-medium text-gray-400 mb-2">About shared character sets</h3>
          <ul className="text-xs text-gray-400 space-y-1">
            <li>This character set was shared via URL and is not stored on any server.</li>
            <li>Saving keeps a copy in your browser&apos;s local storage.</li>
            <li>The original sharer will not see your changes.</li>
          </ul>
        </div>
      </div>
    </>,
  );
}
