/**
 * Runs the GAL compiler on a source program read from stdin and prints the
 * result as JSON. Executed by parser.test.ts in a child process so that a
 * parser that fails to make progress shows up as a timeout instead of
 * wedging the Jest worker — a synchronous infinite loop cannot be
 * interrupted from inside the same process.
 */
import { compile } from "../../../lib/compiler/index";

let source = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
  source += chunk;
});
process.stdin.on("end", () => {
  const result = compile(source);
  process.stdout.write(
    JSON.stringify(
      result.success ? { success: true } : { success: false, errors: result.errors }
    )
  );
});
