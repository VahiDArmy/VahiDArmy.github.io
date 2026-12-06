/* AI Key Lab — Groq Adapter
   Standard OpenAI compatible endpoint with reasoning_effort support.
*/

import { parseErrorResponse } from './base.js';

export const id = 'groq';
export const name = 'Groq';
export const baseUrl = 'https://api.groq.com/openai/v1';

export async function fetchModels(apiKey) {
  const res = await fetch(`${baseUrl}/models`, {
    headers: { 'Authorization': `Bearer ${apiKey}` }
  });
  if (!res.ok) throw await parseErrorResponse(res);
  
  const data = await res.json();
  return data.data.map(m => ({
    id: m.id,
    name: m.id,
    contextLength: m.context_window || 8192,
    reasoning: {
      supported: m.id.includes('deepseek-r1') || m.id.includes('qwq'),
      mandatory: m.id.includes('deepseek-r1-distill-llama-70b'), // Example
      supportsEffort: false
    },
    isFree: true // Most Groq models are on a free tier
  }));
}

export async function* chatStream(apiKey, { model, messages, reasoningEnabled = true }) {
  const payload = {
    model,
    messages,
    stream: true,
  };

  if (reasoningEnabled) {
    payload.reasoning_effort = 'medium'; // Groq standard
  }

  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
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
          if (delta) {
            if (delta.reasoning_content) yield { type: 'reasoning', text: delta.reasoning_content };
            if (delta.content) yield { type: 'content', text: delta.content };
          }
        } catch (e) { /* ignore */ }
      }
    }
  }
}

export async function testKey(apiKey) {
  const start = performance.now();
  try {
    const models = await fetchModels(apiKey);
    const testModel = models.find(m => m.id.includes('llama-3.1-8b')) || models[0];
    
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: testModel.id,
        messages: [{ role: 'user', content: 'Say OK' }],
        max_tokens: 5
      })
    });

    if (!res.ok) throw await parseErrorResponse(res);
    return { success: true, latency: Math.round(performance.now() - start), model: testModel.id };
  } catch (err) {
    return { success: false, latency: Math.round(performance.now() - start), error: err.message, type: err.type };
  }
}
