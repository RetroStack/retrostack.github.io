/**
 * Peripheral plugin interface — describes a loadable peripheral device
 * that can be dynamically attached to a running machine.
 *
 * Peripherals are discovered by the ConfigPanel UI, which shows compatible
 * peripherals for the current machine as toggle switches. When enabled,
 * the peripheral's component is added to the bus and its panel (if any)
 * appears in the layout.
 */

export type PeripheralCategory = "printer" | "sound" | "storage" | "input" | "speech" | "other";

export interface PeripheralPlugin {
  /** Unique peripheral identifier (e.g. "epson-mx80", "votrax-sc01") */
  id: string;
  /** Human-readable name (e.g. "Epson MX-80 Printer") */
  name: string;
  /** Short description of what this peripheral does */
  description: string;
  /** Machine IDs this peripheral is compatible with */
  compatibleMachines: string[];
  /** Category for grouping in the UI */
  category: PeripheralCategory;

  /** Component to instantiate on the bus when enabled */
  component: {
    /** Registry type key (must be registered in the component registry) */
    type: string;
    /** Instance ID for the bus component */
    id: string;
    /** Configuration passed to the component constructor */
    config: Record<string, unknown>;
  };

  /** Optional default port connections to establish when the peripheral is added */
  connections?: { portA: string; portB: string }[];

  /** Optional panel definition — if provided, this panel is added to the layout */
  panel?: {
    /** Panel ID for the layout system */
    id: string;
    /** Tab label */
    label: string;
  };
}
