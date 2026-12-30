import "@testing-library/jest-dom";

// Provide TextEncoder/TextDecoder for jsdom (Node 18+ has them globally, but jsdom may not)
const { TextEncoder, TextDecoder } = require("util");
Object.assign(globalThis, { TextEncoder, TextDecoder });

// Provide Buffer for jsdom
const { Buffer } = require("buffer");
Object.assign(globalThis, { Buffer });

// Mock localStorage
const localStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: (key: string) => store[key] || null,
    setItem: (key: string, value: string) => {
      store[key] = value;
    },
    removeItem: (key: string) => {
      delete store[key];
    },
    clear: () => {
      store = {};
    },
  };
})();

Object.defineProperty(window, "localStorage", {
  value: localStorageMock,
  writable: true,
});

// Mock next/navigation
jest.mock("next/navigation", () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    prefetch: jest.fn(),
    back: jest.fn(),
    forward: jest.fn(),
    refresh: jest.fn(),
  }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}));

// Mock @react-pdf/renderer to avoid native dependencies in tests
jest.mock("@react-pdf/renderer", () => ({
  Page: "Page",
  View: "View",
  Text: "Text",
  StyleSheet: { create: (obj: any) => obj },
  renderToStream: jest.fn(() => ({
    [Symbol.asyncIterator]: function () {
      return {
        next: () => Promise.resolve({ value: Buffer.from("mock pdf"), done: true }),
      };
    },
  })),
}));
