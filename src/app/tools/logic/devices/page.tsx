import type { Metadata } from "next";
import { ErrorBoundary } from "@/core/components/ErrorBoundary";
import { Page as DevicesView } from "@/tools/logic/views/devices/Page";

export const metadata: Metadata = {
  title: "Device Showcase - Logic Simulator - RetroStack",
  description: "Browse every device the logic simulator provides, each with a runnable showcase schematic.",
};

export default function LogicDevicesPage() {
  return (
    <ErrorBoundary subject="the Device Showcase">
      <DevicesView />
    </ErrorBoundary>
  );
}
