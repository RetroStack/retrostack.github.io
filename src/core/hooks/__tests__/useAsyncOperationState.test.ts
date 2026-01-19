/**
 * useAsyncOperationState Hook Tests
 */

import { renderHook, act } from "@testing-library/react";
import { useAsyncOperationState } from "../useAsyncOperationState";

describe("useAsyncOperationState", () => {
  describe("initial state", () => {
    it("starts with loading false and no error", () => {
      const { result } = renderHook(() => useAsyncOperationState());

      expect(result.current.loading).toBe(false);
      expect(result.current.error).toBeNull();
    });
  });

  describe("clearError", () => {
    it("clears the error state", async () => {
      const { result } = renderHook(() => useAsyncOperationState());

      // First, create an error state
      await act(async () => {
        await result.current.execute(async () => {
          throw new Error("Test error");
        });
      });

      expect(result.current.error).toBe("Test error");

      // Clear the error
      act(() => {
        result.current.clearError();
      });

      expect(result.current.error).toBeNull();
    });
  });

  describe("handleError", () => {
    it("sets error state with Error message", () => {
      const { result } = renderHook(() => useAsyncOperationState());

      act(() => {
        result.current.handleError(new Error("Manual error"));
      });

      expect(result.current.error).toBe("Manual error");
    });

    it("calls onError callback", () => {
      const onError = jest.fn();
      const { result } = renderHook(() =>
        useAsyncOperationState({ onError })
      );

      act(() => {
        result.current.handleError(new Error("Error with callback"));
      });

      expect(onError).toHaveBeenCalledWith("Error with callback");
    });

    it("uses default message for unknown error types", () => {
      const { result } = renderHook(() => useAsyncOperationState());

      act(() => {
        result.current.handleError(null);
      });

      expect(result.current.error).toBe("Operation failed");
    });

    it("uses custom default message", () => {
      const { result } = renderHook(() =>
        useAsyncOperationState({ defaultErrorMessage: "Custom default" })
      );

      act(() => {
        result.current.handleError(null);
      });

      expect(result.current.error).toBe("Custom default");
    });
  });

  describe("handleSuccess", () => {
    it("clears error state", async () => {
      const { result } = renderHook(() => useAsyncOperationState());

      // First create an error state
      await act(async () => {
        await result.current.execute(async () => {
          throw new Error("Test error");
        });
      });

      expect(result.current.error).toBe("Test error");

      // Now handle success
      act(() => {
        result.current.handleSuccess("Success message");
      });

      expect(result.current.error).toBeNull();
    });

    it("calls onSuccess callback", () => {
      const onSuccess = jest.fn();
      const { result } = renderHook(() =>
        useAsyncOperationState({ onSuccess })
      );

      act(() => {
        result.current.handleSuccess("Success!");
      });

      expect(onSuccess).toHaveBeenCalledWith("Success!");
    });
  });

  describe("execute", () => {
    it("manages loading state during operation", async () => {
      const { result } = renderHook(() => useAsyncOperationState());

      // Initially not loading
      expect(result.current.loading).toBe(false);

      // Run operation
      await act(async () => {
        await result.current.execute(async () => "result");
      });

      // Loading should be false after completion
      expect(result.current.loading).toBe(false);
    });

    it("returns result on success", async () => {
      const { result } = renderHook(() => useAsyncOperationState());

      let returnValue: string | null = null;

      await act(async () => {
        returnValue = await result.current.execute(async () => "success value");
      });

      expect(returnValue).toBe("success value");
      expect(result.current.error).toBeNull();
    });

    it("calls onSuccess with successMessage", async () => {
      const onSuccess = jest.fn();
      const { result } = renderHook(() =>
        useAsyncOperationState({ onSuccess })
      );

      await act(async () => {
        await result.current.execute(async () => "result", {
          successMessage: "Operation completed",
        });
      });

      expect(onSuccess).toHaveBeenCalledWith("Operation completed");
    });

    it("does not call onSuccess without successMessage", async () => {
      const onSuccess = jest.fn();
      const { result } = renderHook(() =>
        useAsyncOperationState({ onSuccess })
      );

      await act(async () => {
        await result.current.execute(async () => "result");
      });

      expect(onSuccess).not.toHaveBeenCalled();
    });

    it("returns null on error", async () => {
      const { result } = renderHook(() => useAsyncOperationState());

      let returnValue: string | null = "initial";

      await act(async () => {
        returnValue = await result.current.execute(async () => {
          throw new Error("Test error");
        });
      });

      expect(returnValue).toBeNull();
      expect(result.current.error).toBe("Test error");
    });

    it("calls onError callback on error", async () => {
      const onError = jest.fn();
      const { result } = renderHook(() =>
        useAsyncOperationState({ onError })
      );

      await act(async () => {
        await result.current.execute(async () => {
          throw new Error("Failed");
        });
      });

      expect(onError).toHaveBeenCalledWith("Failed");
    });

    it("prefixes error with errorMessage option", async () => {
      const { result } = renderHook(() => useAsyncOperationState());

      await act(async () => {
        await result.current.execute(
          async () => {
            throw new Error("Root cause");
          },
          { errorMessage: "Save failed" }
        );
      });

      expect(result.current.error).toBe("Save failed: Root cause");
    });

    it("clears previous error on new operation", async () => {
      const { result } = renderHook(() => useAsyncOperationState());

      // First operation fails
      await act(async () => {
        await result.current.execute(async () => {
          throw new Error("First error");
        });
      });

      expect(result.current.error).toBe("First error");

      // Second operation succeeds - error should be cleared
      await act(async () => {
        await result.current.execute(async () => "success");
      });

      expect(result.current.error).toBeNull();
    });

    it("sets loading false even when operation throws", async () => {
      const { result } = renderHook(() => useAsyncOperationState());

      await act(async () => {
        await result.current.execute(async () => {
          throw new Error("Error");
        });
      });

      expect(result.current.loading).toBe(false);
    });
  });
});
