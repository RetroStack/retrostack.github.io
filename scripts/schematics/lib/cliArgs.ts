import { projectIdFromName } from "@/tools/schematics/lib/kicad/bundle/prepareBundleInput";

/** The value after `--name`, if given. */
export function option(args: string[], name: string): string | undefined {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
}

/** Every value given for a repeatable `--name`. */
export function options(args: string[], name: string): string[] {
  return args.flatMap((arg, i) => (arg === name && args[i + 1] !== undefined ? [args[i + 1]!] : []));
}

/** Whether `--name` appears. */
export function flag(args: string[], name: string): boolean {
  return args.includes(name);
}

/** A title as an id: lowercase letters, digits and dashes, by the rule that gives a project its id. */
export function slug(text: string): string {
  return projectIdFromName(text);
}
