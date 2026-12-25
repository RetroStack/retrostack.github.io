/**
 * What the evaluation is asked to run, and what a task's check found
 *
 * The two places where the run misreported itself: arguments it could not
 * use, taken as they came, and a check that crashed, counted as the model's
 * failure.
 *
 * @module scripts/assistant/evalRun
 */

export interface EvalPlan {
  models: string[];
  runs: number;
  /** The tasks asked for by id; undefined for all of them. */
  tasks?: string[];
}

/**
 * The run that `--models`, `--runs` and `--tasks` ask for. Throws, saying
 * what the option takes, for a number of runs that is not one and for a task
 * that does not exist: `--runs x` used to run every model zero times, and an
 * unknown task id was dropped without a word.
 */
export function evalPlan(options: { models: string; runs: string; tasks?: string }, knownTasks: readonly string[]): EvalPlan {
  const models = options.models.split(",").filter(Boolean);
  if (models.length === 0) throw new Error("--models takes at least one model id.");

  const runs = Number(options.runs);
  if (options.runs.trim() === "" || !Number.isInteger(runs) || runs < 1) {
    throw new Error(`--runs takes a whole number of 1 or more, not "${options.runs}".`);
  }

  const tasks = options.tasks?.split(",").filter(Boolean);
  const unknown = (tasks ?? []).filter((id) => !knownTasks.includes(id));
  if (unknown.length > 0) throw new Error(`Unknown tasks: ${unknown.join(", ")}. --tasks takes: ${knownTasks.join(", ")}.`);

  return { models, runs, ...(tasks && { tasks }) };
}

/**
 * What a task's check found. A check that throws has not found the model
 * wrong: it is reported as `check threw: <first line>`, where it was a plain
 * failure with nothing to tell the two apart.
 */
export async function settleCheck(check: () => boolean | Promise<boolean>): Promise<{ passed: boolean; error?: string }> {
  try {
    return { passed: await check() };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { passed: false, error: `check threw: ${message.split("\n")[0]}` };
  }
}
