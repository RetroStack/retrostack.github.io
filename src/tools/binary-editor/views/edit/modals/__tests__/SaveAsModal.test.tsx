/*
 * Save As checks whether the name is taken as it is typed. When the check
 * failed, the catch did nothing: the warning for the last name that had been
 * checked stayed under a name it was no longer about, and nothing was logged.
 */
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { SaveAsModal } from "../SaveAsModal";

beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const TAKEN = /A document with this name already exists/;

/** Type a name and let the debounced check run and settle. */
async function typeName(name: string) {
  fireEvent.change(screen.getByPlaceholderText("Enter document name"), { target: { value: name } });
  await act(async () => {
    jest.advanceTimersByTime(350);
  });
}

describe("Save As, when the name check fails", () => {
  it("takes back the warning about the last name it checked, and logs the failure as a warning", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    const refusal = new Error("The database is closed.");
    const onCheckNameExists = jest.fn(async (name: string) => {
      if (name === "Kernal") return true;
      throw refusal;
    });
    render(<SaveAsModal isOpen onClose={() => {}} currentName="" onCheckNameExists={onCheckNameExists} onSave={async () => {}} />);

    await typeName("Kernal");
    await waitFor(() => expect(screen.getByText(TAKEN)).toBeInTheDocument());

    await typeName("Kernal v2");

    await waitFor(() => expect(screen.queryByText(TAKEN)).toBeNull());
    expect(warn).toHaveBeenCalledWith("[binary-editor] could not check whether a document is already named this; saving is still possible:", refusal);
  });
});
