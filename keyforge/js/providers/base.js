/* AI Key Lab — Provider Base Utilities
   Includes safeFetch to catch generic browser "Failed to fetch" errors.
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

export async function safeFetch(url, options = {}) {
  try {
    return await fetch(url, options);
  } catch (err) {
    if (err.name === 'TypeError' && err.message.includes('Failed to fetch')) {
      throw new ProviderError(
        'Network request blocked. Check your internet connection, VPN, or ad-blocker. (The browser refused to connect to the API).',
        { type: 'network' }
      );
    }
    throw err;
  }
}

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
  else if (message.toLowerCase().includes('provider returned error')) type = 'provider_error';

  return new ProviderError(message, { type, status: response.status, body });
}
