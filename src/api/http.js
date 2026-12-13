export class ApiError extends Error {
  constructor(kind, message, { status, source } = {}) {
    super(message);
    this.name = 'ApiError';
    this.kind = kind; // offline | timeout | rate-limit | http | network | parse
    this.status = status;
    this.source = source;
  }
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * GET JSON with timeout, one retry on 429/503 (honouring Retry-After), and
 * typed errors the UI can turn into friendly messages.
 */
export async function getJson(url, { source = 'API', signal, timeout = 12000, retries = 1 } = {}) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new ApiError('offline', 'You appear to be offline.', { source });
  }

  const ctrl = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    ctrl.abort();
  }, timeout);
  const onAbort = () => ctrl.abort();
  if (signal) {
    if (signal.aborted) ctrl.abort();
    else signal.addEventListener('abort', onAbort, { once: true });
  }

  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { Accept: 'application/json' } });
    if (res.status === 429 || res.status === 503) {
      if (retries > 0) {
        const ra = Number(res.headers.get('Retry-After'));
        const delay = Number.isFinite(ra) && ra > 0 ? Math.min(ra * 1000, 4000) : 1500;
        clearTimeout(timer);
        await wait(delay);
        return getJson(url, { source, signal, timeout, retries: retries - 1 });
      }
      throw new ApiError('rate-limit', `${source} is limiting requests right now.`, { status: res.status, source });
    }
    if (!res.ok) {
      throw new ApiError('http', `${source} returned an error (${res.status}).`, { status: res.status, source });
    }
    try {
      return await res.json();
    } catch {
      throw new ApiError('parse', `${source} sent an unreadable response.`, { source });
    }
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err?.name === 'AbortError') {
      if (signal?.aborted && !timedOut) throw err; // caller cancelled: let it bubble silently
      throw new ApiError('timeout', `${source} took too long to respond.`, { source });
    }
    throw new ApiError('network', `Could not reach ${source}.`, { source });
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener('abort', onAbort);
  }
}

export const isAbort = (e) => e?.name === 'AbortError';

export function describeError(err) {
  if (!err) return '';
  if (err.kind === 'offline') return 'You are offline. Reconnect to search the catalogues.';
  if (err.kind === 'rate-limit') return `${err.source || 'A catalogue'} is rate-limiting requests. Try again in a minute.`;
  if (err.kind === 'timeout') return `${err.source || 'A catalogue'} is slow to respond.`;
  return err.message || 'Something went wrong while contacting a catalogue.';
}
