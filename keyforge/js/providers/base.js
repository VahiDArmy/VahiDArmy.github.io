/* AI Key Lab — Provider Base Utilities
   Shared helpers for fetch requests, SSE streaming, and error parsing.
*/

export class ProviderError extends Error {
  constructor(message, { type = 'unknown', status = 0, body = null } = {}) {
    super(message);
    this.name = 'ProviderError';
    this.type = type;
    this.status = status;
    this.body = body;
  }
}

/**
 * Generic error parser for HTTP responses.
 */
export async function parseErrorResponse(response) {
  let body = null;
  try { body = await response.json(); } catch { /* ignore */ }
  
  let message = `HTTP ${response.status}`;
  if (body?.error?.message) message = body.error.message;
  else if (body?.message) message = body.message;
  else if (body?.error) message = String(body.error);

  let type = 'network';
  if (response.status === 401 || response.status === 403) type = 'auth';
  else if (response.status === 429) type = 'quota';
  else if (response.status === 404) type = 'model_not_found';
  else if (response.status >= 500) type = 'server';
  else if (body?.error?.code === 'invalid_request_error') type = 'invalid_request';

  return new ProviderError(message, { type, status: response.status, body });
}

/**
 * Parses Server-Sent Events (SSE) from a ReadableStream.
 * Yields parsed JSON objects.
 */
export async function* parseSSE(response) {
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop(); // keep the last incomplete line

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith(':')) continue;
        
        if (trimmed.startsWith('data: ')) {
          const data = trimmed.slice(6);
          if (data === '[DONE]') return;
          try {
            yield JSON.parse(data);
          } catch (e) {
            console.warn('SSE JSON parse error', e, data);
          }
        }
      }
    }
  } finally {
    reader.releaseLock();
  }
}
