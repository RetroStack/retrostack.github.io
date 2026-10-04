/**
 * How a command to the model worker fails, on the page's side.
 *
 * Its own module so code that only handles the failure, such as the
 * assistant's store, does not load the client and, through it, the worker.
 *
 * @module core/agent/assistant/lib/llmError
 */

import type { LlmErrorCode } from "@/core/agent/assistant/lib/protocol";

export class LlmError extends Error {
  constructor(
    readonly code: LlmErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "LlmError";
  }
}
