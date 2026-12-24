import { describeHistory, moveHistory, type EditorHistory } from "../history";

/** An editor with three steps, standing on `at`, that moves as a real one does: each move makes a new editor object. */
function editorAt(at: number) {
  const steps = [
    { label: "Opened", timestamp: Date.UTC(2026, 10, 21, 9, 0, 0) },
    { label: "Draw pixel", timestamp: Date.UTC(2026, 10, 21, 9, 1, 0) },
    { label: "Invert", timestamp: Date.UTC(2026, 10, 21, 9, 2, 0) },
  ];
  const make = (index: number): EditorHistory => ({
    history: steps,
    historyIndex: index,
    canUndo: index > 0,
    canRedo: index < steps.length - 1,
    undo: () => (current = make(index - 1)),
    redo: () => (current = make(index + 1)),
    jumpToHistory: (to) => (current = make(to)),
  });
  let current = make(at);
  const commits: number[] = [];
  const ctx = {
    commit: <T,>(fn: () => T) => {
      commits.push(current.historyIndex);
      return fn();
    },
  };
  return { read: () => current, ctx, commits };
}

describe("describeHistory", () => {
  it("says where the editor stands and lists every step with its label and time", () => {
    expect(describeHistory(editorAt(1).read())).toEqual({
      current: 1,
      canUndo: true,
      canRedo: true,
      steps: [
        { index: 0, label: "Opened", at: "2026-11-21T09:00:00.000Z" },
        { index: 1, label: "Draw pixel", at: "2026-11-21T09:01:00.000Z" },
        { index: 2, label: "Invert", at: "2026-11-21T09:02:00.000Z" },
      ],
    });
  });

  it("says there is nothing to undo at the first step, and nothing to redo at the last", () => {
    expect(describeHistory(editorAt(0).read())).toMatchObject({ canUndo: false, canRedo: true });
    expect(describeHistory(editorAt(2).read())).toMatchObject({ canUndo: true, canRedo: false });
  });
});

describe("moveHistory", () => {
  it("undoes one step and says where the editor stands then", () => {
    const { read, ctx, commits } = editorAt(2);

    expect(moveHistory(read, { action: "undo" }, ctx, "x_get_history")).toEqual({ current: 1, label: "Draw pixel" });
    // The move went through the call's commit, once.
    expect(commits).toEqual([2]);
  });

  it("redoes one step", () => {
    const { read, ctx } = editorAt(0);

    expect(moveHistory(read, { action: "redo" }, ctx, "x_get_history")).toEqual({ current: 1, label: "Draw pixel" });
  });

  it("jumps to a step, the first included", () => {
    const { read, ctx } = editorAt(2);

    expect(moveHistory(read, { action: "jump", index: 0 }, ctx, "x_get_history")).toEqual({ current: 0, label: "Opened" });
  });

  it("refuses to undo at the first step and to redo at the last, and moves nothing", () => {
    const first = editorAt(0);
    expect(() => moveHistory(first.read, { action: "undo" }, first.ctx, "x_get_history")).toThrow(expect.objectContaining({ code: "conflict", message: "There is nothing to undo." }));
    expect(first.commits).toEqual([]);

    const last = editorAt(2);
    expect(() => moveHistory(last.read, { action: "redo" }, last.ctx, "x_get_history")).toThrow(expect.objectContaining({ code: "conflict", message: "There is nothing to redo." }));
    expect(last.read().historyIndex).toBe(2);
  });

  it("refuses a jump with no index, naming the tool that lists the steps", () => {
    const { read, ctx, commits } = editorAt(1);

    expect(() => moveHistory(read, { action: "jump" }, ctx, "charrom_get_history")).toThrow(
      expect.objectContaining({ code: "invalid-input", message: "jump needs an index (charrom_get_history)." }),
    );
    expect(commits).toEqual([]);
  });

  it("refuses a jump past the last step, saying how many there are", () => {
    const { read, ctx } = editorAt(1);

    expect(() => moveHistory(read, { action: "jump", index: 3 }, ctx, "x_get_history")).toThrow(
      expect.objectContaining({ code: "invalid-input", message: "There are 3 steps; the last is 2." }),
    );
    expect(read().historyIndex).toBe(1);
  });
});
