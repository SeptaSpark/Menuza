import * as domMatchers from '@testing-library/jest-dom/matchers';
import type { TestingLibraryMatchers } from '@testing-library/jest-dom/matchers';
import { cleanup, configure } from '@testing-library/react';
import { afterEach, expect, vi } from 'vitest';

declare module 'vitest' {
  interface Matchers<T> extends TestingLibraryMatchers<unknown, T> {}
}

expect.extend(domMatchers);
afterEach(cleanup);
// Pages are loaded on demand, and on a busy machine the first load can take longer than the default second.
configure({ asyncUtilTimeout: 5_000 });

// What the pages use and jsdom does not have. The database tests run without a DOM.
if (typeof window !== 'undefined') {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
  Element.prototype.scrollIntoView = vi.fn();
  Element.prototype.scrollTo = vi.fn();
  window.scrollTo = vi.fn();
  window.matchMedia = (media) => ({ matches: false, media, onchange: null, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => false });
  window.IntersectionObserver = class {
    readonly root = null; readonly rootMargin = ''; readonly scrollMargin = ''; readonly thresholds = [];
    observe() {} unobserve() {} disconnect() {} takeRecords() { return []; }
  };
  // The router makes a Request for each page change. Node's Request refuses jsdom's AbortSignal, and no route reads it.
  const NodeRequest = globalThis.Request;
  globalThis.Request = class extends NodeRequest {
    constructor(input: RequestInfo | URL, init?: RequestInit) { super(input, { ...init, signal: null }); }
  };
  URL.createObjectURL = () => 'blob:test';
  URL.revokeObjectURL = () => undefined;
}
