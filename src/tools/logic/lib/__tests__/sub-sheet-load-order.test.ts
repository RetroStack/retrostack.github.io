/**
 * The device registry is whole whichever module a page reaches first.
 *
 * The Schematic device's file and the registry import each other. A module
 * that imported the device's file before the registry had loaded got a
 * registry built while that file was half-read: the Schematic device was
 * `undefined` in it. The Properties panel reads a sub-sheet now, so the
 * reader is a module of its own that calls nothing as it loads.
 */
it("has the Schematic device when the sub-sheet reader is loaded before the registry", async () => {
  await jest.isolateModulesAsync(async () => {
    const { parseSchematicConfig } = await import("@/tools/logic/lib/sub-sheet");
    const { getDeviceDefinition } = await import("@/tools/logic/lib/devices/index");

    expect(getDeviceDefinition("SCHEMATIC")?.displayName).toBe("Schematic");
    const sheet = JSON.stringify({ nextDeviceId: 1, devices: [{ id: "D0", type: "SHEET_INPUT", config: { label: "A" }, pinConfig: {} }], connections: [] });
    expect(parseSchematicConfig(sheet)).toMatchObject({ parseError: null, sheetInputs: [{ deviceId: "D0", label: "A" }], sheetOutputs: [] });
  });
});

it("has it when the registry is loaded first, as the editor loads it", async () => {
  await jest.isolateModulesAsync(async () => {
    const { getDeviceDefinition } = await import("@/tools/logic/lib/devices/index");
    const { parseSchematicConfig } = await import("@/tools/logic/lib/sub-sheet");

    expect(getDeviceDefinition("SCHEMATIC")?.displayName).toBe("Schematic");
    expect(parseSchematicConfig("")).toMatchObject({ parseError: null, sheetInputs: [], sheetOutputs: [] });
  });
});
