import 'fake-indexeddb/auto';
import '@testing-library/jest-dom/vitest';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return [...store.keys()][index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };
}

function needsMemoryLocalStorage(): boolean {
  try {
    return typeof globalThis.localStorage?.clear !== 'function'
      || typeof globalThis.localStorage?.getItem !== 'function'
      || typeof globalThis.localStorage?.setItem !== 'function';
  } catch {
    return true;
  }
}

if (needsMemoryLocalStorage()) {
  Object.defineProperty(globalThis, 'localStorage', {
    value: createMemoryStorage(),
    configurable: true,
  });
}
