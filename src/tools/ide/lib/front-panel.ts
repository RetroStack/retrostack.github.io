/**
 * An Altair's or IMSAI's front panel as the page works it: the switches drawn
 * on it, and what each one sends the machine. The panel's own buttons and
 * the agent's tool both go through here.
 *
 * @module tools/ide/lib/front-panel
 */

import type { FrontPanelAction } from "@/tools/ide/lib/core/emulator/components/generic/front-panel";
import { useActionsStore } from "@/tools/ide/store/actions-store";

/** The control switches, by the label on each, in the order they are drawn. */
export const FRONT_PANEL_BUTTONS = ["EXAMINE", "EXAMINE NEXT", "DEPOSIT", "DEPOSIT NEXT", "RUN", "STOP", "SINGLE STEP", "RESET"] as const;

export type FrontPanelButton = (typeof FRONT_PANEL_BUTTONS)[number];

export const isFrontPanelButton = (label: string): label is FrontPanelButton => (FRONT_PANEL_BUTTONS as readonly string[]).includes(label);

const PANEL_ACTIONS: Partial<Record<FrontPanelButton, FrontPanelAction>> = {
  EXAMINE: "examine",
  "EXAMINE NEXT": "examineNext",
  DEPOSIT: "deposit",
  "DEPOSIT NEXT": "depositNext",
};

/** Set the sixteen switches, A15 on the left. */
export function setFrontPanelSwitches(value: number): void {
  useActionsStore.getState().send?.({ type: "frontPanel", action: "switches", value: value & 0xffff });
}

/**
 * Work one of the control switches. RUN starts the machine where it stands,
 * with what is in its memory: the toolbar's Run builds the editor's program
 * first, which would replace whatever was just toggled in.
 */
export function pressFrontPanelButton(button: FrontPanelButton): void {
  const actions = useActionsStore.getState();
  const action = PANEL_ACTIONS[button];
  if (action) actions.send?.({ type: "frontPanel", action });
  else if (button === "RUN") actions.send?.({ type: "start" });
  else if (button === "STOP") actions.onPause?.();
  else if (button === "SINGLE STEP") actions.onStep?.();
  else actions.send?.({ type: "cpuReset" });
}
