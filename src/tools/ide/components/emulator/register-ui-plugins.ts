/**
 * Main-thread display registration.
 *
 * The counterpart to registerAllPlugins(), which now registers hardware only. Calling this
 * is what makes a machine renderable; calling that is what makes it runnable.
 */

import { registerUiPlugin } from "./ui-plugin";
import { registerSharedDisplayAdapters } from "./shared-display-adapters";
import { trs80UiPlugin, apple1UiPlugin, c64UiPlugin } from "./system-ui-plugins";
import { peripheralUiPlugin } from "./peripheral-ui-plugins";

let registered = false;

export function registerAllUiPlugins(): void {
  if (registered) return;
  registered = true;

  registerUiPlugin(trs80UiPlugin);
  registerUiPlugin(apple1UiPlugin);
  registerUiPlugin(c64UiPlugin);

  // Front panels, trainers and terminals, which belong to no single system.
  registerSharedDisplayAdapters();

  // Panels for the optional peripherals the ConfigPanel can enable.
  registerUiPlugin(peripheralUiPlugin);
}
