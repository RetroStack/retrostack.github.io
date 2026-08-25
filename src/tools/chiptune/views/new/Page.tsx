"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/core/components/Button";
import { Slider } from "@/core/components/Slider";
import { useToast } from "@/core/components/toast/useToast";
import { PageLayout } from "@/layout/PageLayout";
import { SONG_TEMPLATES, type SongTemplate } from "@/tools/chiptune/lib/content/templates";
import { setTempo } from "@/tools/chiptune/lib/model/reducers";
import { toSerializedSong } from "@/tools/chiptune/lib/storage/interfaces";
import { chiptuneStorage } from "@/tools/chiptune/lib/storage/storage";
import { CHIPTUNE_EDIT_PATH } from "@/tools/chiptune/lib/toolConfig";

/** A tempo anyone can tap along to, and the one most tutorials assume. */
const DEFAULT_BPM = 120;

/**
 * Start a new song.
 *
 * The templates come first and the name second: choosing what the song *is*
 * shapes everything after it, while a name can be changed at any time.
 */
export function Page() {
  const router = useRouter();
  const toast = useToast();

  const [templateId, setTemplateId] = useState<string>("simple-loop");
  const [name, setName] = useState("Untitled Song");
  const [bpm, setBpm] = useState(DEFAULT_BPM);
  const [isCreating, setIsCreating] = useState(false);

  const handleCreate = useCallback(
    async (template: SongTemplate) => {
      setIsCreating(true);
      try {
        const built = template.build(name.trim() || "Untitled Song");
        const song = bpm === built.tempo.bpm ? built : setTempo(built, bpm).song;

        await chiptuneStorage.initialize();
        const id = await chiptuneStorage.save(toSerializedSong(song));
        router.push(`${CHIPTUNE_EDIT_PATH}/?id=${id}`);
      } catch (caught) {
        console.error("Failed to create song:", caught);
        toast.error("Could not create the song");
        setIsCreating(false);
      }
    },
    [name, bpm, router, toast],
  );

  return (
    <PageLayout
      title="New Song"
      titleColor="amber"
      description="Pick a starting point — you can add or remove tracks at any time"
      backUrl="/tools/chiptune-studio"
      backText="Back to Songs"
    >
      <div className="flex flex-col gap-6 max-w-3xl">
        <section>
          <h2 className="text-sm font-medium text-gray-300 mb-3">Starting point</h2>
          <div className="grid-fluid gap-4">
            {SONG_TEMPLATES.map((template) => (
              <button
                key={template.id}
                type="button"
                onClick={() => setTemplateId(template.id)}
                aria-pressed={template.id === templateId}
                className={`card-retro p-4 text-left hover-glow-cyan transition-all ${
                  template.id === templateId ? "ring-2 ring-retro-cyan ring-offset-2 ring-offset-retro-dark" : ""
                }`}
              >
                <span className="block text-sm font-semibold text-retro-cyan">{template.name}</span>
                <span className="block text-[10px] font-mono text-retro-pink mt-0.5">{template.summary}</span>
                <span className="block text-xs text-gray-400 mt-2">{template.description}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="card-retro p-6 flex flex-col gap-4">
          <label className="flex flex-col gap-1">
            <span className="text-[10px] text-gray-400 uppercase tracking-wider">Name</span>
            <input
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={80}
              className="w-full px-3 py-2 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white placeholder-gray-400 focus:outline-none focus:border-retro-cyan transition-colors"
              placeholder="Untitled Song"
            />
          </label>

          <Slider
            label="Tempo"
            value={bpm}
            onChange={setBpm}
            min={40}
            max={220}
            accent="cyan"
            formatValue={(value) => `${value} BPM`}
          />
          <p className="text-[10px] text-gray-500">
            120 BPM is a common starting tempo; slower suits a pad or a lullaby, faster suits an arcade tune. It can be
            changed while the song plays.
          </p>
        </section>

        <div>
          <Button
            onClick={() => {
              const template = SONG_TEMPLATES.find((entry) => entry.id === templateId);
              if (template) void handleCreate(template);
            }}
            variant="pink"
            disabled={isCreating}
          >
            {isCreating ? "Creating…" : "Create song"}
          </Button>
        </div>
      </div>
    </PageLayout>
  );
}
