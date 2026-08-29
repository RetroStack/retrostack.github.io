"use client";

import { PageLayout } from "@/layout/PageLayout";
import { PlayIcon } from "@/tools/ide/components/ui/icons/PlayIcon";
import { PauseIcon } from "@/tools/ide/components/ui/icons/PauseIcon";
import { StepIntoIcon } from "@/tools/ide/components/ui/icons/StepIntoIcon";
import { StepOverIcon } from "@/tools/ide/components/ui/icons/StepOverIcon";
import { StepOutIcon } from "@/tools/ide/components/ui/icons/StepOutIcon";
import { AssembleIcon } from "@/tools/ide/components/ui/icons/AssembleIcon";
import { PowerIcon } from "@/tools/ide/components/ui/icons/PowerIcon";
import { ResetIcon } from "@/tools/ide/components/ui/icons/ResetIcon";
import { CrtIcon } from "@/tools/ide/components/ui/icons/CrtIcon";
import { TurboIcon } from "@/tools/ide/components/ui/icons/TurboIcon";
import { ChipIcon } from "@/tools/ide/components/ui/icons/ChipIcon";
import { RamIcon } from "@/tools/ide/components/ui/icons/RamIcon";
import { ScreenIcon } from "@/tools/ide/components/ui/icons/ScreenIcon";
import { KeyboardIcon } from "@/tools/ide/components/ui/icons/KeyboardIcon";
import { WrenchIcon } from "@/tools/ide/components/ui/icons/WrenchIcon";
import { TrackPCIcon } from "@/tools/ide/components/ui/icons/TrackPCIcon";
import { InspectIcon } from "@/tools/ide/components/ui/icons/InspectIcon";
import { BreakpointDotIcon } from "@/tools/ide/components/ui/icons/BreakpointDotIcon";
import { PencilIcon } from "@/tools/ide/components/ui/icons/PencilIcon";
import { CloseIcon } from "@/tools/ide/components/ui/icons/CloseIcon";

interface IconEntry {
  name: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  component: React.FC<any>;
}

interface IconGroup {
  label: string;
  description: string;
  icons: IconEntry[];
}

const groups: IconGroup[] = [
  {
    label: "Debug Controls",
    description: "Used in DebugControlButtons for stepping through code",
    icons: [
      { name: "PlayIcon", component: PlayIcon },
      { name: "PauseIcon", component: PauseIcon },
      { name: "StepIntoIcon", component: StepIntoIcon },
      { name: "StepOverIcon", component: StepOverIcon },
      { name: "StepOutIcon", component: StepOutIcon },
    ],
  },
  {
    label: "Power & Reset",
    description: "Used in Toolbar for machine power and reset",
    icons: [
      { name: "PowerIcon", component: PowerIcon },
      { name: "ResetIcon", component: ResetIcon },
    ],
  },
  {
    label: "Emulator Controls",
    description: "Used in EmulatorControls for display and speed settings",
    icons: [
      { name: "CrtIcon", component: CrtIcon },
      { name: "TurboIcon", component: TurboIcon },
    ],
  },
  {
    label: "Editor",
    description: "Used in AssembleButton to trigger assembly",
    icons: [{ name: "AssembleIcon", component: AssembleIcon }],
  },
  {
    label: "Configuration",
    description: "Used in ConfigPanel for machine component indicators",
    icons: [
      { name: "ChipIcon", component: ChipIcon },
      { name: "RamIcon", component: RamIcon },
      { name: "ScreenIcon", component: ScreenIcon },
      { name: "KeyboardIcon", component: KeyboardIcon },
      { name: "WrenchIcon", component: WrenchIcon },
    ],
  },
  {
    label: "Debugger",
    description:
      "Used in BreakpointsPanel, DisassemblyPanel, and MemoryPanel",
    icons: [
      { name: "TrackPCIcon", component: TrackPCIcon },
      { name: "InspectIcon", component: InspectIcon },
      { name: "BreakpointDotIcon", component: BreakpointDotIcon },
      { name: "PencilIcon", component: PencilIcon },
      { name: "CloseIcon", component: CloseIcon },
    ],
  },
];

function IconCard({ name, component: Icon }: IconEntry) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-retro-grid/50 bg-retro-navy/50 p-4 transition-colors hover:bg-retro-purple/30">
      <div className="flex h-12 w-12 items-center justify-center rounded-md bg-retro-grid/30">
        <Icon className="h-6 w-6" fill="currentColor" />
      </div>
      <span className="text-xs text-text-muted">{name}</span>
    </div>
  );
}

export function Page() {
  return (
    <PageLayout
      title="Icon Reference"
      titleColor="amber"
      description={`All ${groups.reduce((n, g) => n + g.icons.length, 0)} icons used in the application, grouped by feature area.`}
      backUrl="/tools/ide"
      backText="Back to the IDE"
    >
      <div className="space-y-10">
        {groups.map((group) => (
          <section key={group.label}>
            <h2 className="mb-1 text-lg font-semibold text-text-primary">{group.label}</h2>
            <p className="mb-4 text-xs text-text-muted">
              {group.description}
            </p>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(120px,1fr))] gap-3">
              {group.icons.map((icon) => (
                <IconCard key={icon.name} {...icon} />
              ))}
            </div>
          </section>
        ))}
      </div>
    </PageLayout>
  );
}
