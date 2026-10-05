/**
 * The Device Showcase page's agent tools: the Device picker's list, picking a
 * demo, and the link to the device's catalogue page.
 *
 * @module tools/logic/views/devices/useShowcaseAgentTools
 */

import { useRouter } from "next/navigation";
import { useLayoutEffect, useRef } from "react";
import { useAgentTools } from "@/core/agent/hooks/useAgentTools";
import { navigateAfterCall } from "@/core/agent/lib/navigation";
import { AgentToolError } from "@/core/agent/lib/registry";
import { SHOWCASE_SPECS } from "@/tools/logic/lib/agent/devices/specs";
import type { ShowcaseSchematic } from "@/tools/logic/lib/devices";

export interface ShowcaseChoice {
  deviceType: string;
  /** The picker's label: the category and the device's name. */
  label: string;
  showcase: ShowcaseSchematic;
  /** The device's Component Catalog page, where it has one. */
  catalogPage: string | null;
}

export interface ShowcaseAgentToolsOptions {
  choices: readonly ShowcaseChoice[];
  selected: string;
  select(deviceType: string): void;
}

export function useShowcaseAgentTools(options: ShowcaseAgentToolsOptions): void {
  const router = useRouter();
  const latest = useRef(options);
  useLayoutEffect(() => {
    latest.current = options;
  });

  const describe = (choice: ShowcaseChoice) => ({
    device: choice.deviceType,
    label: choice.label,
    title: choice.showcase.title,
    description: choice.showcase.description,
    catalogPage: choice.catalogPage,
  });

  useAgentTools(SHOWCASE_SPECS, {
    devices_list_showcases: ({ search, offset = 0, limit = 50 }) => {
      const query = search?.toLowerCase();
      // As the picker's search does: on the label it shows.
      const matches = latest.current.choices.filter((choice) => !query || choice.label.toLowerCase().includes(query) || choice.deviceType.toLowerCase().includes(query));
      return {
        open: latest.current.selected,
        total: matches.length,
        devices: matches.slice(offset, offset + limit).map((choice) => ({ device: choice.deviceType, label: choice.label })),
      };
    },

    devices_open_showcase: ({ device }, ctx) => {
      const choice = latest.current.choices.find((candidate) => candidate.deviceType === device);
      if (!choice) throw new AgentToolError("not-found", `${device} has no demo; devices_list_showcases lists those that do.`);
      ctx.commit(() => latest.current.select(device));
      return describe(choice);
    },

    devices_open_catalog_page: () => {
      const choice = latest.current.choices.find((candidate) => candidate.deviceType === latest.current.selected);
      if (!choice?.catalogPage) throw new AgentToolError("conflict", `${latest.current.selected} has no page in the Component Catalog.`);
      return navigateAfterCall(router.push, choice.catalogPage, { device: choice.deviceType });
    },
  });
}
