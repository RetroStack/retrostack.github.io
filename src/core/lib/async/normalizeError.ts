/**
 * Error Normalization Utility
 *
 * Converts unknown error types to consistent error messages.
 */

/**
 * Convert an unknown error to a string message
 *
 * @param err - Unknown error value (could be Error, string, or anything)
 * @param defaultMessage - Default message if error cannot be converted
 * @returns Human-readable error message
 */
export function normalizeError(
  err: unknown,
  defaultMessage: string = "An error occurred"
): string {
  if (err instanceof Error) {
    return err.message;
  }

  if (typeof err === "string") {
    return err;
  }

  if (
    err &&
    typeof err === "object" &&
    "message" in err &&
    typeof err.message === "string"
  ) {
    return err.message;
  }

  return defaultMessage;
}
