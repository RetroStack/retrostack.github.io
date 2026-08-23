import type { BusComponent } from "@/tools/ide/lib/types/emulator";

export type ComponentFactory = (
  id: string,
  config: Record<string, unknown>
) => BusComponent;

export class ComponentRegistry {
  private factories = new Map<string, ComponentFactory>();

  register(type: string, factory: ComponentFactory): void {
    this.factories.set(type, factory);
  }

  create(
    type: string,
    id: string,
    config: Record<string, unknown>
  ): BusComponent {
    const factory = this.factories.get(type);
    if (!factory) {
      throw new Error(`Unknown component type: "${type}"`);
    }
    return factory(id, config);
  }

  has(type: string): boolean {
    return this.factories.has(type);
  }

  getRegisteredTypes(): string[] {
    return [...this.factories.keys()];
  }
}

/** Global default registry */
export const defaultRegistry = new ComponentRegistry();
