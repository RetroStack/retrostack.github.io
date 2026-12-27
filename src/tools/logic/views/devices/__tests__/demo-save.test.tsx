/**
 * A demo saved from the Device Showcase opens in the Logic Simulator.
 *
 * The showcase's agent could read a demo, as a description of its devices
 * and wiring, and not save it: what devices_get_schematic returns is no file
 * logic_open_file takes. devices_save_file returns the file the demo's own
 * Download writes.
 */
import { callOk, mountAgentSurface } from "@/core/agent/testing/runAgentContracts";
import { Page as ShowcasePage } from "@/tools/logic/views/devices/Page";
import { Page as SimulatorPage } from "@/tools/logic/views/Page";

jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn() }), useSearchParams: () => new URLSearchParams() }));
jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));

beforeAll(() => {
  Object.defineProperty(SVGElement.prototype, "getBBox", { configurable: true, value: () => ({ x: 0, y: 0, width: 40, height: 12 }) });
});

beforeEach(() => window.localStorage.clear());

it("what devices_save_file returns for a demo, logic_open_file opens as that circuit", async () => {
  // The showcase opens on the AND gate's demo: two sources into the gate, which drives an LED.
  const showcase = await mountAgentSurface(<ShowcasePage />, { surface: "/tools/logic/devices", timeoutMs: 20_000 });
  const saved = await callOk<{ text: string; name: string }>(showcase.ctx, "devices_save_file", { kind: "circuit" });
  const described = JSON.parse((await callOk<{ text: string }>(showcase.ctx, "devices_get_schematic")).text);
  showcase.view.unmount();

  const simulator = await mountAgentSurface(<SimulatorPage />, { surface: "/tools/logic", timeoutMs: 20_000 });
  const opened = await callOk(simulator.ctx, "logic_open_file", { file: { name: saved.name, text: saved.text } });

  expect(opened).toMatchObject({ opened: "schematic.json", kind: "circuit", devices: 4, wires: 3 });
  // The same devices, wired the same way, as the demo's own tool described them.
  const reopened = JSON.parse((await callOk<{ text: string }>(simulator.ctx, "logic_get_schematic")).text);
  expect(reopened.devices.map((device: { id: string; type: string }) => [device.id, device.type])).toEqual(described.devices.map((device: { id: string; type: string }) => [device.id, device.type]));
  expect(reopened.wires).toEqual(described.wires);
}, 60_000);
