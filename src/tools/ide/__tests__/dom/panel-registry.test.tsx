/**
 * Panels contributed by UI plugins must be resolvable by the layout.
 *
 * PeripheralPlugin.panel declared a panel id on the hardware side and the layout's factory
 * looked an unknown id up in a map that nothing ever wrote to, so enabling the printer
 * could only ever produce "Unknown panel: printer-output".
 */
import "@/tools/ide/testing/dom-setup";
import { registerAllUiPlugins } from "@/tools/ide/components/emulator/register-ui-plugins";
import { panelLabel, resolvePanel } from "@/tools/ide/components/emulator/panel-registry";
import PrinterOutputPanel from "@/tools/ide/components/emulator/PrinterOutputPanel";
import { registerAllPeripherals } from "@/tools/ide/lib/core/emulator/components/peripherals/register";
import { peripheralRegistry } from "@/tools/ide/lib/core/peripheral-registry";
import { PANEL_IDS } from "@/tools/ide/lib/default-layout";

registerAllUiPlugins();
registerAllPeripherals();

describe("panel registry", () => {
  it("resolves the printer output panel outside the built-in PANEL_IDS", () => {
    expect(Object.values(PANEL_IDS)).not.toContain("printer-output");
    expect(resolvePanel("printer-output")).toBe(PrinterOutputPanel);
    expect(panelLabel("printer-output")).toBe("Printer Output");
  });

  it("has a component and the declared label for every panel a peripheral declares", () => {
    const declared = peripheralRegistry.getAll().flatMap((p) => (p.panel ? [p.panel] : []));
    expect(declared.length).toBeGreaterThan(0);
    for (const panel of declared) {
      expect(resolvePanel(panel.id)).toBeDefined(); // panel.id
      expect(panelLabel(panel.id)).toBe(panel.label);
    }
  });

  it("knows nothing about ids no plugin registered", () => {
    expect(resolvePanel("no-such-panel")).toBeUndefined();
    expect(panelLabel("no-such-panel")).toBeUndefined();
  });
});
