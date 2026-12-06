/* AI Key Lab — Provider Registry
   Central hub to access adapters and run tests.
*/

import * as openrouter from './openrouter.js';
import * as gemini from './gemini.js';
import * as groq from './groq.js';
import * as custom from './custom.js';

const providers = {
  [openrouter.id]: openrouter,
  [gemini.id]: gemini,
  [groq.id]: groq,
  [custom.id]: custom,
};

export function getProvider(id) {
  return providers[id];
}

export function listProviders() {
  return Object.values(providers);
}

/**
 * Runs a diagnostic test for a specific key.
 * @param {string} providerId 
 * @param {string} apiKey 
 */
export async function testKey(providerId, apiKey) {
  const provider = getProvider(providerId);
  if (!provider) {
    return { success: false, error: `Unknown provider: ${providerId}` };
  }
  
  try {
    return await provider.testKey(apiKey);
  } catch (err) {
    return { success: false, latency: 0, error: err.message, type: err.type };
  }
}
