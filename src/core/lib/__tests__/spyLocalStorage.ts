/**
 * A `localStorage` whose every call is a spy, for a suite that puts it in
 * `window.localStorage`'s place and asserts on what a hook read and wrote.
 *
 * Where a suite only needs somewhere to keep values, `createMemoryStorage()`
 * is the one to give the hook.
 */
export function createSpyLocalStorage() {
  let store: Record<string, string> = {};
  return {
    getItem: jest.fn((key: string) => store[key] || null),
    setItem: jest.fn((key: string, value: string) => {
      store[key] = value;
    }),
    removeItem: jest.fn((key: string) => {
      delete store[key];
    }),
    clear: jest.fn(() => {
      store = {};
    }),
    get length() {
      return Object.keys(store).length;
    },
    key: jest.fn((index: number) => Object.keys(store)[index] || null),
    /** What is stored, for an assertion that goes around the spies. */
    _getStore: () => store,
    _setStore: (newStore: Record<string, string>) => {
      store = newStore;
    },
  };
}
