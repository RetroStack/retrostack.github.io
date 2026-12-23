/**
 * useTabList
 *
 * The tab pattern for a strip of tabs: the roles, which tab is selected, one
 * tab stop for the whole strip, and the keys that move along it.
 *
 * A strip built from plain buttons is a tab stop per button in front of its
 * content, says nothing about which one is chosen except by colour, and does
 * not answer the arrow keys. Spread these props onto the strip, each tab and
 * each panel, and keep whatever styling they have.
 *
 * ```tsx
 * const { tabListProps, getTabProps, getPanelProps } = useTabList({ tabs, activeTab, onSelect: setActiveTab });
 *
 * <div {...tabListProps}>
 *   {tabs.map((tab) => <button key={tab.id} {...getTabProps(tab.id)} onClick={() => setActiveTab(tab.id)}>{tab.label}</button>)}
 * </div>
 * <div {...getPanelProps(activeTab)}>{content}</div>
 * ```
 *
 * The arrow keys along the strip select as they move, and wrap: left and
 * right on a horizontal strip, up and down on a vertical one. The other pair
 * is left to the browser, which scrolls with it. Home and End go to the first
 * and the last tab. A disabled tab is passed over.
 *
 * @module core/hooks/useTabList
 */
import { useCallback, useId, type KeyboardEvent } from "react";

export interface TabListTab {
  id: string;
  disabled?: boolean;
}

export interface UseTabListOptions {
  tabs: readonly TabListTab[];
  /** The selected tab's id. */
  activeTab: string;
  /** Called when a key moves the selection. Clicks stay with the caller's own `onClick`. */
  onSelect: (id: string) => void;
  /** Which way the strip runs. Defaults to "horizontal". */
  orientation?: "horizontal" | "vertical";
  /**
   * What the element ids start with: `<prefix>-tab-<id>` and
   * `<prefix>-panel-<id>`. Defaults to an id of this strip's own, so two
   * strips on a page cannot share one.
   */
  idPrefix?: string;
}

export interface TabListProps {
  role: "tablist";
  "aria-orientation": "horizontal" | "vertical";
  onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
}

export interface TabProps {
  id: string;
  role: "tab";
  "aria-selected": boolean;
  "aria-controls": string;
  /** One tab stop for the strip: the selected tab's. */
  tabIndex: 0 | -1;
}

export interface TabPanelProps {
  id: string;
  role: "tabpanel";
  "aria-labelledby": string;
}

export interface UseTabListReturn {
  tabListProps: TabListProps;
  getTabProps: (id: string) => TabProps;
  getPanelProps: (id: string) => TabPanelProps;
}

export function useTabList({
  tabs,
  activeTab,
  onSelect,
  orientation = "horizontal",
  idPrefix,
}: UseTabListOptions): UseTabListReturn {
  const ownPrefix = useId();
  const prefix = idPrefix ?? ownPrefix;
  const tabId = useCallback((id: string) => `${prefix}-tab-${id}`, [prefix]);
  const panelId = useCallback((id: string) => `${prefix}-panel-${id}`, [prefix]);

  const onKeyDown = useCallback(
    (event: KeyboardEvent<HTMLElement>) => {
      const enabled = tabs.filter((tab) => !tab.disabled);
      if (enabled.length === 0) return;
      const current = enabled.findIndex((tab) => tab.id === activeTab);
      const [back, forward] = orientation === "horizontal" ? ["ArrowLeft", "ArrowRight"] : ["ArrowUp", "ArrowDown"];
      let next: number;

      switch (event.key) {
        case forward:
          next = (current + 1) % enabled.length;
          break;
        case back:
          // From nowhere (the selected tab is disabled or gone), back is the last tab.
          next = current < 0 ? enabled.length - 1 : (current - 1 + enabled.length) % enabled.length;
          break;
        case "Home":
          next = 0;
          break;
        case "End":
          next = enabled.length - 1;
          break;
        default:
          return;
      }

      event.preventDefault();
      const target = enabled[next];
      onSelect(target.id);
      document.getElementById(tabId(target.id))?.focus();
    },
    [tabs, activeTab, onSelect, orientation, tabId],
  );

  const getTabProps = useCallback(
    (id: string): TabProps => ({
      id: tabId(id),
      role: "tab",
      "aria-selected": id === activeTab,
      "aria-controls": panelId(id),
      tabIndex: id === activeTab ? 0 : -1,
    }),
    [activeTab, tabId, panelId],
  );

  const getPanelProps = useCallback(
    (id: string): TabPanelProps => ({ id: panelId(id), role: "tabpanel", "aria-labelledby": tabId(id) }),
    [tabId, panelId],
  );

  return {
    tabListProps: { role: "tablist", "aria-orientation": orientation, onKeyDown },
    getTabProps,
    getPanelProps,
  };
}
