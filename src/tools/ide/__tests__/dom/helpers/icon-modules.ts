/**
 * Every icon in `components/ui/icons/`, in one map.
 *
 * They are one-line SVG components with no logic, so a table-driven render is
 * the whole of what is worth asserting: that each is a real component, emits an
 * `svg`, and honours the `className` every call site passes it.
 */
import { AssembleIcon } from "@/tools/ide/components/ui/icons/AssembleIcon";
import { BreakpointDotIcon } from "@/tools/ide/components/ui/icons/BreakpointDotIcon";
import { ChipIcon } from "@/tools/ide/components/ui/icons/ChipIcon";
import { CloseIcon } from "@/tools/ide/components/ui/icons/CloseIcon";
import { CrtIcon } from "@/tools/ide/components/ui/icons/CrtIcon";
import { InspectIcon } from "@/tools/ide/components/ui/icons/InspectIcon";
import { KeyboardIcon } from "@/tools/ide/components/ui/icons/KeyboardIcon";
import { PauseIcon } from "@/tools/ide/components/ui/icons/PauseIcon";
import { PencilIcon } from "@/tools/ide/components/ui/icons/PencilIcon";
import { PhosphorIcon } from "@/tools/ide/components/ui/icons/PhosphorIcon";
import { PlayIcon } from "@/tools/ide/components/ui/icons/PlayIcon";
import { PowerIcon } from "@/tools/ide/components/ui/icons/PowerIcon";
import { RamIcon } from "@/tools/ide/components/ui/icons/RamIcon";
import { ResetIcon } from "@/tools/ide/components/ui/icons/ResetIcon";
import { ScreenIcon } from "@/tools/ide/components/ui/icons/ScreenIcon";
import { StepIntoIcon } from "@/tools/ide/components/ui/icons/StepIntoIcon";
import { StepOutIcon } from "@/tools/ide/components/ui/icons/StepOutIcon";
import { StepOverIcon } from "@/tools/ide/components/ui/icons/StepOverIcon";
import { TrackPCIcon } from "@/tools/ide/components/ui/icons/TrackPCIcon";
import { TurboIcon } from "@/tools/ide/components/ui/icons/TurboIcon";
import { WrenchIcon } from "@/tools/ide/components/ui/icons/WrenchIcon";
import type { ComponentType } from "react";
import type { IconProps } from "@/tools/ide/components/ui/icons/IconProps";

/**
 * `BreakpointDotIcon` also takes a required `fill`, so the map is typed by the
 * props every icon accepts rather than by one signature they all share.
 */
export const ALL_ICONS: Record<string, ComponentType<IconProps>> = {
  // The one icon with an extra required prop; it defaults sensibly without it,
  // and the table only ever passes `className`.
  BreakpointDotIcon: BreakpointDotIcon as ComponentType<IconProps>,
  AssembleIcon,
  ChipIcon,
  CloseIcon,
  CrtIcon,
  InspectIcon,
  KeyboardIcon,
  PauseIcon,
  PencilIcon,
  PhosphorIcon,
  PlayIcon,
  PowerIcon,
  RamIcon,
  ResetIcon,
  ScreenIcon,
  StepIntoIcon,
  StepOutIcon,
  StepOverIcon,
  TrackPCIcon,
  TurboIcon,
  WrenchIcon,
};
