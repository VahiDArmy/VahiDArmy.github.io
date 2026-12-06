/* AI Key Lab — Custom OpenAI-compatible Adapter
   For providers not natively integrated.
*/

import { parseErrorResponse } from './base.js';

export const id = 'custom';
export const name = 'Custom OpenAI-compatible';

// Note: In a real app, baseUrl would be configurable per key.
// For this phase, we default to a mock or require the user to supply it later.
const baseUrl = 'https://api.openai.com/v1'; 

export async function fetchModels(apiKey) {
  const res = await fetch(`${baseUrl}/models`, {
    headers: { 'Authorization': `Bearer ${apiKey}` }
  });
  if (!res.ok) throw await parseErrorResponse(res);
  const data = await res.json();
  return data.data.map(m => ({
    id: m.id, name: m.id, contextLength: 4096,
    reasoning: { supported: false }, isFree: false
  }));
}

export async function* chatStream(apiKey, { model, messages }) {
  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, messages, stream: true })
  });
  if (!res.ok) throw await parseErrorResponse(res);
  
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop();
    for (const line of lines) {
      if (line.startsWith('data: ')) {
        const dataStr = line.slice(6);
        if (dataStr === '[DONE]') return;
        try {
          const data = JSON.parse(dataStr);
          const delta = data.choices?.[0]?.delta;
          if (delta?.content) yield { type: 'content', text: delta.content };
        } catch (e) { /* ignore */ }
      }
    }
  }
}

export async function testKey(apiKey) {
  const start = performance.now();
  try {
    await fetchModels(apiKey);
    return { success: true, latency: Math.round(performance.now() - start) };
  } catch (err) {
    return { success: false, latency: Math.round(performance.now() - start), error: err.message, type: err.type };
  }
}
