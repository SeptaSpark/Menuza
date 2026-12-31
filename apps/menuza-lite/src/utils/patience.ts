import { ApiError } from '../services/api';

const PATIENCE_MS = 20_000;

/** A request on a dying connection can hang for minutes; better to offer "try again". */
export function withTimeout<T>(request: Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new ApiError('network', 'This took too long to load.')), PATIENCE_MS);
    request.then(resolve, reject).finally(() => window.clearTimeout(timer));
  });
}
