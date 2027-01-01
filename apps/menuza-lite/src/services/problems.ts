import type { Problem } from '../types';

/** The most one open page may send, so that a fault in a loop does not flood the list. */
const LIMIT = 5;
// Lost connections, files replaced by a newer release, and what browsers and their extensions report by themselves.
const NOT_OURS = /fetch|network|load failed|importing a module|module script|abort|timed? ?out|ResizeObserver|^Script error/i;

let send: ((problem: Problem) => Promise<void>) | null = null;
const sent = new Set<string>();

/** An answer with a code came from the server, even when it says that something took too long. */
const hasCode = (cause: unknown) => typeof cause === 'object' && cause !== null && 'code' in cause && typeof cause.code === 'string' && cause.code !== '';

function describe(cause: unknown): string {
  if (typeof cause !== 'object' || cause === null) return String(cause);
  const { name, message, code, stack } = cause as { name?: unknown; message?: unknown; code?: unknown; stack?: unknown };
  const label = [typeof code === 'string' ? code : name, message].filter((part) => typeof part === 'string' && part).join(': ');
  // The place in the published code, like "index-a1b2.js:4:1200", without the rest of the stack.
  const place = typeof stack === 'string' ? /([\w.-]+\.js):(\d+):(\d+)/.exec(stack)?.[0] : undefined;
  return place ? `${label} (${place})` : label;
}

/**
 * Tells the SeptaMenu team that something broke. Says what and on which page, never who.
 * "service" is an unexpected answer from the database; "crash" is a fault in this app.
 */
export function reportProblem(kind: Problem['kind'], cause: unknown): void {
  // An ApiError was reported where it was made, if it was unexpected.
  if (!send || (cause instanceof Error && cause.name === 'ApiError')) return;
  const message = describe(cause);
  if (!message || (!hasCode(cause) && NOT_OURS.test(message)) || sent.has(message) || sent.size >= LIMIT) return;
  sent.add(message);
  void send({ kind, message, page: window.location.pathname });
}

/** Starts reporting, including faults that no code caught. Returns a function that stops it. */
export function watchProblems(report: (problem: Problem) => Promise<void>): () => void {
  send = report;
  sent.clear();
  // Extensions run in the same page: only faults in our own files count.
  const ours = (cause: unknown) => cause instanceof Error && (cause.stack ?? '').includes(window.location.origin);
  const onError = (event: ErrorEvent) => { if (event.filename.startsWith(window.location.origin)) reportProblem('crash', event.error ?? event.message); };
  const onRejection = (event: PromiseRejectionEvent) => { if (ours(event.reason)) reportProblem('crash', event.reason); };
  window.addEventListener('error', onError);
  window.addEventListener('unhandledrejection', onRejection);
  return () => {
    send = null;
    window.removeEventListener('error', onError);
    window.removeEventListener('unhandledrejection', onRejection);
  };
}
