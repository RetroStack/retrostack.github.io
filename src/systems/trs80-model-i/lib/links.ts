/**
 * Every link the TRS-80 Model I page shows, and every source its facts cite.
 *
 * The project links are the central repository's README, grouped: all of its
 * working links, with the README's own clearance warnings kept as notes. Its
 * LICENSE link is left out because the file does not exist. The facts cite
 * the documents of the Model I hardware reference, which are listed here too,
 * so the page never cites something it does not also link.
 */

export interface ExternalLink {
  label: string;
  url: string;
  description: string;
  /** A caution the source gives with the link. */
  note?: string;
}

export interface LinkGroup {
  title: string;
  links: readonly ExternalLink[];
}

/** A page of this site. */
export interface SiteLink {
  label: string;
  href: string;
  description: string;
}

const repo = (name: string) => `https://github.com/RetroStack/${name}`;

const LOW_PROFILE =
  "Use only the low-profile DIP switch, the solder jumpers or the detached configuration: the Model I case leaves little clearance";

export const CENTRAL_REPOSITORY: ExternalLink = {
  label: "TRS-80-Model-I",
  url: repo("TRS-80-Model-I"),
  description: "The central repository for all of RetroStack's TRS-80 Model I projects",
};

export const REV_A_BOARD: ExternalLink = {
  label: "Revision A",
  url: repo("TRS-80-Model-I-A-E1"),
  description: "Replica of the original board revision A",
};

export const REV_E_BOARD: ExternalLink = {
  label: "Revision E",
  url: repo("TRS-80-Model-I-E-E1"),
  description: "Replica of the original board revision E",
};

/** The central repository's README, in its order, grouped by what the projects are. */
export const PROJECT_LINK_GROUPS: readonly LinkGroup[] = [
  {
    title: "Main boards",
    links: [
      REV_A_BOARD,
      { label: "Revision D", url: repo("TRS-80-Model-I-D-E1"), description: "Replica of the original board revision D" },
      REV_E_BOARD,
      {
        label: "Revision G",
        url: repo("TRS-80-Model-I-G-E1"),
        description: "Replica of the original board revision G, with BOM and Gerbers; the preferred build",
      },
      {
        label: "Revision Jap-20",
        url: repo("TRS-80-Model-I-Jap20-E1"),
        description: "Replica of the original Japanese board revision 20 (HE11E011520)",
      },
      {
        label: "Revision Jap-50",
        url: repo("TRS-80-Model-I-Jap50-E1"),
        description: "Replica of the original Japanese board revision 50 (HE11E011550); the preferred Japanese build",
      },
    ],
  },
  {
    title: "Keyboards",
    links: [
      { label: "ALPS Keyboard PCB", url: repo("TRS-80-Model-I-Keyboard-ALPS"), description: "Replica of the original ALPS keyboard PCB" },
      { label: "MX Keyboard", url: repo("TRS-80-Model-I-Keyboard-MX"), description: "Replacement keyboard with MX keyswitches and keycaps" },
      {
        label: "Keyboard Adapter",
        url: repo("TRS-80-Model-I-Keyboard-Adapter"),
        description: "Lets TEC and Tandy Model I keyboards be used on either system",
      },
      {
        label: "TRS-80 USB Keyboard Adapter",
        url: repo("TRS-80-USB-Keyboard"),
        description: "Connects an original TRS-80 keyboard to a USB host, such as a Raspberry Pi running an emulator",
      },
    ],
  },
  {
    title: "Display and power",
    links: [
      { label: "Mini Monitor", url: repo("TRS-80_Model-I_Mini-Monitor"), description: "A 65% scale Model I monitor case for modern 8\" LCDs" },
      {
        label: "Power Supply (New Design)",
        url: repo("TRS-80-Model-I-Power-Supply-New"),
        description: "Power supply for the Model I, providing both its AC and DC voltages",
      },
      {
        label: "Power Supply (Deprecated)",
        url: repo("TRS-80-Model-I-Power-Supply"),
        description: "An earlier design; the new one is favoured",
      },
    ],
  },
  {
    title: "Parts and mods",
    links: [
      { label: "Parts", url: repo("TRS-80-Model-I-Parts"), description: "Recreated Model I parts, printable on a 3D printer or made other ways" },
      {
        label: "XRX-III Mod",
        url: repo("TRS-80-Model-I-XRX-III"),
        description: "A simple hardware mod that fixes cassette loading on earlier versions of the Level II ROM",
      },
    ],
  },
  {
    title: "ROMs and character generator",
    links: [
      { label: "System ROMs", url: repo("TRS-80-Model-I-System-ROMs"), description: "System ROM binaries and bundles, for use with the adapters below" },
      { label: "2332 & 2364 ROM Adapter", url: repo("2332_2364-ROM_Adapter"), description: "Replaces the original system ROMs", note: LOW_PROFILE },
      {
        label: "Character Generator Adapter",
        url: repo("MCM776x_CharGen_Adapter"),
        description: "Replaces the original character generator chip",
        note: `${LOW_PROFILE}, and chips sit right in front of this one`,
      },
      { label: "Character Generator ROMs", url: repo("Character_Generator_ROMs"), description: "Dumps of many character generators" },
      {
        label: "TRS-80 Model 1 character ROMs",
        url: `${repo("Character_Generator_ROMs")}/tree/main/TRS-80%20Model%201`,
        description: "The Model I's character generator dumps",
      },
    ],
  },
  {
    title: "Expansion and accessories",
    links: [
      {
        label: "Expansion Interface Rev D",
        url: repo("TRS-80-Model-I-Expansion-Interface-Rev-D"),
        description: "Replica of the original Expansion Interface, revision D",
      },
      {
        label: "Mini Amplifier",
        url: repo("Mini-Amplifier"),
        description: "The mini amplifier often sold with a Model I; on the cassette port it is a speaker for some games",
      },
    ],
  },
  {
    title: "Support",
    links: [
      {
        label: "Patreon",
        url: "https://www.patreon.com/RetroStack",
        description: "Support RetroStack's documentation, videos and free replacement parts",
      },
    ],
  },
];

export const REFERENCE_REPOSITORY: ExternalLink = {
  label: "TRS-80 Model I hardware reference",
  url: repo("TRS-80-Model-I-Info"),
  description: "What is true of the Model I across every revision, where every testable claim has an executable assertion",
};

const REFERENCE_DOCUMENTS = {
  "docs/revisions.md": ["Which machine are we talking about?", "The four US main boards, the two Japanese ones, and every wiring difference between them"],
  "docs/video.md": ["The video system", "Seven bits stored and the eighth rebuilt, block graphics, the character generators and 32-column mode"],
  "docs/keyboard.md": ["The keyboard", "The matrix, why a read is the OR of the selected rows, and the ROM scan timing that drops emulated keys"],
  "docs/cassette.md": ["The cassette interface", "A two-bit DAC that rests at 0.46 V, an input flip-flop any port FF write clears, and the motor relay"],
  "docs/floppy.md": ["The floppy disk system", "The FD1771, a motor one-shot that clears drive select, a synthesised READY, and two ways to add double density"],
  "docs/rs232.md": ["The serial interface", "Four ports on E8–EB, two baud rates at once, and why Model I serial software polls"],
  "docs/sources.md": ["Sources", "Every source, how much it can carry, and where each has been caught being wrong"],
  "docs/schematics-model-1-rev-g.md": ["Rev G, sheet by sheet", "A reading of the Rev G main board's schematics"],
  "docs/schematics-japanese-model-1.md": ["The Japanese board", "Two character generators, the port FF flip-flop that picks one, and PAL"],
  "docs/schematics-model-1-ei-rev-d.md": ["Expansion Interface Rev D, sheet by sheet", "The 37Ex decode, the 40 Hz timer, the FD1771, the printer and the RAM banks"],
  "docs/schematics-percom-doubler.md": ["The Percom Doubler", "Two controllers on one board, and the 37EC write that chooses between them"],
  "docs/schematics-model-1-rs232.md": ["The RS-232-C card", "An HD6402 and a COM8116 on ports E8–EB"],
  "netlists/README.md": ["Netlists", "All eleven boards as text: every component, pin and connection"],
  "verify/README.md": ["The verification harness", "One assertion per claim, and mutation tests proving the assertions can fail"],
} as const satisfies Record<string, readonly [string, string]>;

export type ReferenceDocument = keyof typeof REFERENCE_DOCUMENTS;

/** A document of the hardware reference, as a link. */
export function referenceDoc(path: ReferenceDocument): ExternalLink {
  const [label, description] = REFERENCE_DOCUMENTS[path];
  return { label, url: `${REFERENCE_REPOSITORY.url}/blob/main/${path}`, description };
}

/** The reference, then each of its documents. */
export const REFERENCE_LINKS: readonly ExternalLink[] = [
  REFERENCE_REPOSITORY,
  ...(Object.keys(REFERENCE_DOCUMENTS) as ReferenceDocument[]).map(referenceDoc),
];

/** The reference's licence, which its attribution links. */
export const REFERENCE_LICENCE: ExternalLink = {
  label: "MIT licence",
  url: `${REFERENCE_REPOSITORY.url}/blob/main/LICENSE`,
  description: "The licence of the hardware reference",
};

/** RetroStack's other Model I repositories, which the central README does not list. */
export const RELATED_REPOSITORIES: readonly ExternalLink[] = [
  { label: "TRS-80 Model I Emulator", url: repo("TRS-80-Model-I-Emulator"), description: "A TRS-80 Model I emulator an LLM can drive" },
  { label: "Test Harness", url: repo("TRS-80-Model-I-Test-Harness"), description: "A test harness for the Model I" },
  { label: "Arduino Library", url: repo("TRS-80-Model-I-Arduino-Library"), description: "An Arduino library for the Model I" },
  { label: "KiCAD Libraries", url: repo("KiCAD-Libraries"), description: "The KiCad symbol and footprint libraries all of RetroStack's boards use" },
  { label: "Games", url: repo("TRS-80-Model-I-Games"), description: "Model I games, written with Claude Code" },
];

/** Every external link the page shows, each once. */
export function externalLinks(): ExternalLink[] {
  return [
    CENTRAL_REPOSITORY,
    ...PROJECT_LINK_GROUPS.flatMap((group) => group.links),
    ...REFERENCE_LINKS,
    REFERENCE_LICENCE,
    ...RELATED_REPOSITORIES,
  ];
}

/** The site's tools that work with the Model I. */
export const SITE_TOOLS: readonly SiteLink[] = [
  { label: "KiCad Viewer", href: "/tools/schematics", description: "Every board below, schematic and PCB side by side and cross-probed" },
  { label: "Character ROM Editor", href: "/tools/character-rom-editor", description: "The Model I's character generator sets are among its built-in sets" },
  {
    label: "Assembly IDE",
    href: "/tools/ide",
    description: "Emulates the Model I with Level I or Level II BASIC, the Expansion Interface with or without double density, and a diagnostic ROM",
  },
  { label: "Tape Converter", href: "/tools/tape-converter", description: "Converts TRS-80 .cas tapes to and from audio, and lists the Level II BASIC on them" },
  { label: "Disk Converter", href: "/tools/disk-converter", description: "Converts between the JV1, JV3 and DMK disk images TRS-80 emulators use" },
];

/** A chip in the site's component catalogue, and the part it plays in the Model I. */
export interface KeyChip extends SiteLink {
  slug: string;
}

const chip = (slug: string, label: string, description: string): KeyChip => ({ slug, label, href: `/resources/components/${slug}`, description });

export const KEY_CHIPS: readonly KeyChip[] = [
  chip("z80", "Z80", "The CPU"),
  chip("mk4116", "MK4116", "16K × 1 DRAM: eight on a 16K main board, sixteen in the Expansion Interface"),
  chip("2332", "2332", "4K mask ROM: both ROM sockets before Rev G, one on Rev G"),
  chip("2364", "2364", "8K mask ROM: Rev G's first ROM socket"),
  chip("74ls02", "74LS02", "Rebuilds video bit 6 as NOR(D5, D7)"),
  chip("74ls157", "74LS157", "Multiplexes the DRAM address and the CPU's and display's access to video RAM"),
  chip("74ls175", "74LS175", "The port FF latch: cassette output, motor and display width"),
];
