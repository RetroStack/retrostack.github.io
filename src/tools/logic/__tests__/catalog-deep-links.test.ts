/**
 * The component catalog deep-links simulator devices by id. The layering
 * rules keep resources code from importing tool code, so the cross-check
 * that every linked id exists in the registry lives on the tool's side of
 * the boundary - the side that owns the ids.
 */
import { ALL_COMPONENTS } from "@/resources/catalog/lib/catalog";
import { IC_74XX_DEVICES } from "@/tools/logic/lib/devices/74xx/index";

describe("catalog simulator deep links", () => {
  it("references only devices the registry actually has", () => {
    const linked = ALL_COMPONENTS.filter((e) => e.simulatorDeviceId);
    expect(linked.length).toBeGreaterThan(150);
    for (const entry of linked) {
      expect(IC_74XX_DEVICES).toHaveProperty(entry.simulatorDeviceId!);
    }
  });
});
