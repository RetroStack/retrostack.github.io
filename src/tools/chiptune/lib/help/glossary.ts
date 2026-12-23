/**
 * Every word this tool uses that a non-musician has no reason to know.
 *
 * The brief was "easy, but fully featured", and the honest way to keep both is
 * to use the real words and explain them — a tool that renames ADSR to "sound
 * shape" is easier for ten minutes and then leaves you unable to read anything
 * else ever written about chip music.
 *
 * One plain sentence each, no jargon inside the definitions, and a `where` line
 * saying which part of the screen the term belongs to so a reader can go and
 * look at the thing.
 *
 * @module tools/chiptune/lib/help/glossary
 */

export interface GlossaryEntry {
  term: string;
  /** Plain-language definition. One or two sentences, no jargon inside. */
  definition: string;
  /** Where in the tool the term shows up. */
  where: string;
  /** Related terms, by exact `term`. */
  see?: string[];
}

export type GlossaryGroup = "structure" | "sound" | "chips";

export interface GlossarySection {
  id: GlossaryGroup;
  title: string;
  blurb: string;
  entries: GlossaryEntry[];
}

export const GLOSSARY: GlossarySection[] = [
  {
    id: "structure",
    title: "Putting a song together",
    blurb: "The pieces a song is built from, from the outside in.",
    entries: [
      {
        term: "Track",
        definition:
          "One lane of the arrangement, and one sound chip. Everything on a track is played by that chip, so it can sound at most three notes at once.",
        where: "The list down the left of the studio.",
        see: ["Voice", "Clip"],
      },
      {
        term: "Pattern",
        definition:
          "A short piece of music — a bar or two of a bass line, a drum beat, a riff. It is the thing that repeats.",
        where: "The editor at the bottom of the studio.",
        see: ["Clip", "Loop"],
      },
      {
        term: "Clip",
        definition:
          "A pattern placed at a particular point in the song. The same pattern can be placed many times, and changing it changes every place it appears.",
        where: "The coloured blocks on the arrangement.",
        see: ["Pattern"],
      },
      {
        term: "Loop",
        definition:
          "Playing something over and over. A pattern's length is where it loops back to the start, which is why the length is worth getting right first.",
        where: "The pattern length control above the piano roll.",
        see: ["Pattern"],
      },
      {
        term: "Row",
        definition:
          "The smallest unit of time in a song. Four rows make a beat by default, so one row is a sixteenth note.",
        where: "The columns of the piano roll and the arrangement.",
        see: ["Beat", "Bar"],
      },
      {
        term: "Beat",
        definition: "What you tap your foot to. The tempo in BPM is how many beats fit in a minute.",
        where: "The bar:beat readout in the transport.",
        see: ["Row", "Bar", "Tempo"],
      },
      {
        term: "Bar",
        definition: "A group of beats, four by default. Music is counted in bars, and sections start on one.",
        where: "The numbered ruler above the arrangement.",
        see: ["Beat"],
      },
      {
        term: "Tempo",
        definition: "How fast the song plays, in beats per minute. 120 is a brisk walk; 76 is a lullaby.",
        where: "The BPM box in the transport.",
        see: ["Beat"],
      },
      {
        term: "Chord",
        definition:
          "Two or more notes played together. A chord track says which chord is playing at each point, and the piano roll then shows you which notes fit right there.",
        where: "The lane above the arrangement.",
        see: ["Key", "Scale"],
      },
      {
        term: "Key",
        definition:
          "The set of notes a song mostly uses, named after the one it settles on — C major, A minor. Staying inside it is the easiest way to sound deliberate.",
        where: "The In key toggle above the piano roll.",
        see: ["Scale", "Chord"],
      },
      {
        term: "Scale",
        definition:
          "The pattern of steps that makes a key. Major sounds bright, minor sounds sad — that is most of what you need from the distinction.",
        where: "The In key toggle above the piano roll.",
        see: ["Key"],
      },
    ],
  },
  {
    id: "sound",
    title: "Shaping a sound",
    blurb: "How an instrument gets its character, in the words the panels use.",
    entries: [
      {
        term: "Instrument",
        definition:
          "A recipe for a sound: which waveform, how it starts and stops, and how it changes while it is held. Notes point at one.",
        where: "The Sound tab of the inspector.",
        see: ["Waveform", "Macro"],
      },
      {
        term: "Voice",
        definition:
          "One note a chip can sound at a time. Both chips here have three, so a four-note chord loses a note — the tool marks the one that will not be heard.",
        where: "The note colours in the piano roll.",
        see: ["Track"],
      },
      {
        term: "Waveform",
        definition:
          "The shape of the sound. A square is hollow and buzzy, a sawtooth is bright and rough, a triangle is soft, and noise is a hiss you can make into drums.",
        where: "The Sound tab, and the scope.",
        see: ["Pulse width", "Noise"],
      },
      {
        term: "ADSR",
        definition:
          "Attack, decay, sustain, release — how loud a note gets, how fast, and how it fades. A short attack is a pluck, a long one is a swell.",
        where: "The SID instrument panel.",
        see: ["Envelope"],
      },
      {
        term: "Envelope",
        definition: "Anything that changes over the life of a note, most often its volume.",
        where: "The instrument panels.",
        see: ["ADSR", "Macro"],
      },
      {
        term: "Macro",
        definition:
          "A list of values, one per frame, that a note steps through as it plays. This is how chip music does vibrato, arpeggios and volume shapes — it is a tiny program per note.",
        where: "The instrument panels.",
        see: ["Arpeggio", "Envelope"],
      },
      {
        term: "Arpeggio",
        definition:
          "Playing a chord's notes one after another instead of together, fast enough that it sounds like one buzzy note. The classic trick for having chords on a three-voice chip.",
        where: "The Arpeggio macro in an instrument.",
        see: ["Macro", "Chord"],
      },
      {
        term: "Pulse width",
        definition:
          "How lopsided a square wave is. Halfway is hollow; nearly closed is thin and nasal. Sweeping it slowly is the sound most people mean by 'chiptune'.",
        where: "The SID instrument panel.",
        see: ["PWM", "Waveform"],
      },
      {
        term: "PWM",
        definition: "Pulse width modulation — moving the pulse width while a note plays, which makes it shimmer.",
        where: "The SID instrument panel.",
        see: ["Pulse width"],
      },
      {
        term: "Filter",
        definition:
          "Removes part of the sound. A low-pass filter takes off the bright top, so closing one during a note makes it go from harsh to warm.",
        where: "The SID instrument panel.",
        see: ["Cutoff", "Resonance"],
      },
      {
        term: "Cutoff",
        definition: "Where a filter starts removing things. Low cutoff, dark sound; high cutoff, bright sound.",
        where: "The SID filter section.",
        see: ["Filter"],
      },
      {
        term: "Resonance",
        definition:
          "Emphasis right at the cutoff point, which makes a filter sweep sound like a vowel. Too much and it whistles.",
        where: "The SID filter section.",
        see: ["Filter", "Cutoff"],
      },
      {
        term: "Vibrato",
        definition: "A small wobble in pitch while a note is held, the way a singer holds a long note.",
        where: "The instrument panels.",
      },
      {
        term: "Velocity",
        definition: "How hard a note is played, and so how loud it is. Hidden by default — every note gets a sensible one.",
        where: "The note properties.",
      },
      {
        term: "Stem",
        definition: "One track exported on its own, so it can be mixed elsewhere.",
        where: "The export page.",
      },
    ],
  },
  {
    id: "chips",
    title: "The chips",
    blurb: "What the two sound chips are and the words their datasheets use.",
    entries: [
      {
        term: "AY-3-8910",
        definition:
          "The chip in the ZX Spectrum 128, the Amstrad CPC and the MSX. Three square waves, one noise source and one hardware envelope — spiky, bright and unmistakable.",
        where: "The chip choice when adding a track.",
        see: ["YM2149", "Noise"],
      },
      {
        term: "YM2149",
        definition:
          "Yamaha's version of the AY, used in the Atari ST. Same design, finer volume steps, so it sounds slightly smoother.",
        where: "The AY chip settings.",
        see: ["AY-3-8910"],
      },
      {
        term: "SID",
        definition:
          "The MOS 6581 in the Commodore 64, and the most famous sound chip ever made. Three voices, each with its own envelope, through one filter.",
        where: "The chip choice when adding a track.",
        see: ["Filter", "Ring modulation"],
      },
      {
        term: "6581 and 8580",
        definition:
          "Two versions of the SID. The 6581 is the early one — noisier, with a wilder filter; the 8580 is cleaner and more predictable. Both are here.",
        where: "The SID chip settings.",
        see: ["SID"],
      },
      {
        term: "Noise",
        definition:
          "A hiss with no pitch, made by a circuit flipping bits in a fixed but unpredictable-sounding order. Every chip drum is noise shaped by a volume envelope.",
        where: "The instrument panels.",
        see: ["LFSR", "Waveform"],
      },
      {
        term: "LFSR",
        definition:
          "Linear-feedback shift register — the circuit that makes the noise. It repeats eventually, which is why chip noise has a texture rather than being pure hiss.",
        where: "Under the hood.",
        see: ["Noise"],
      },
      {
        term: "Ring modulation",
        definition:
          "Multiplying two voices together, which produces a metallic clang unlike anything either makes alone. It costs a voice, because it needs both.",
        where: "The SID instrument panel.",
        see: ["Hard sync", "Voice"],
      },
      {
        term: "Hard sync",
        definition:
          "Restarting one voice every time another completes a cycle, which tears the waveform and makes it scream. Also costs a voice.",
        where: "The SID instrument panel.",
        see: ["Ring modulation", "Voice"],
      },
      {
        term: "Register",
        definition:
          "One of the numbered settings inside a chip. Music is made by writing new values into them fifty times a second — which is what a VGM file is a recording of.",
        where: "The VGM and SID dump exports.",
        see: ["VGM"],
      },
      {
        term: "VGM",
        definition:
          "A file holding every value written to a chip, with the timing. Playing it back re-runs the chip, so it stays exact instead of becoming a recording.",
        where: "The export page.",
        see: ["Register"],
      },
      {
        term: "Frame",
        definition:
          "One fiftieth of a second — a screen refresh on the machines these chips came from, and the beat that every macro steps to.",
        where: "Under the hood, and in macro lengths.",
        see: ["Macro"],
      },
    ],
  },
];

/** Every term, flattened, for lookup and for the search box. */
export function allTerms(): GlossaryEntry[] {
  return GLOSSARY.flatMap((section) => section.entries);
}

/** One term by name, for the test that every cross-reference names a real term. */
export function findTerm(term: string): GlossaryEntry | undefined {
  return allTerms().find((entry) => entry.term.toLowerCase() === term.toLowerCase());
}

/** Case-insensitive search across terms and definitions. */
export function searchGlossary(query: string): GlossaryEntry[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return allTerms();

  return allTerms().filter(
    (entry) =>
      entry.term.toLowerCase().includes(needle) ||
      entry.definition.toLowerCase().includes(needle) ||
      entry.where.toLowerCase().includes(needle),
  );
}
