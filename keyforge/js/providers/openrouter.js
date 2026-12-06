import { parseErrorResponse } from './base.js';

export const id = 'openrouter';
export const name = 'OpenRouter';
export const baseUrl = 'https://openrouter.ai/api/v1';

export async function fetchModels(apiKey) {
  const res = await fetch(`${baseUrl}/models`, {
    headers: { 'Authorization': `Bearer ${apiKey}` }
  });
  if (!res.ok) throw await parseErrorResponse(res);
  
  const data = await res.json();
  return data.data.map(m => ({
    id: m.id,
    name: m.name,
    contextLength: m.context_length,
    pricing: m.pricing,
    reasoning: m.reasoning ? {
      supported: true,
      mandatory: !!m.reasoning.mandatory,
      defaultEffort: m.reasoning.default_effort,
      supportsEffort: !!m.reasoning.supports_effort
    } : { supported: false },
    isFree: m.id.includes(':free') || (parseFloat(m.pricing.prompt) === 0 && parseFloat(m.pricing.completion) === 0)
  }));
}

function buildReasoningPayload(enabled, effort) {
  if (!enabled) return { exclude: true };
  const payload = { exclude: false };
  if (effort) payload.effort = effort;
  return payload;
}

export async function* chatStream(apiKey, { model, messages, reasoningEnabled = true, reasoningEffort = 'medium' }) {
  const payload = { model, messages, stream: true };

  if (model !== 'openrouter/free' && model !== 'openrouter/auto') {
    payload.reasoning = buildReasoningPayload(reasoningEnabled, reasoningEffort);
  }

  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': window.location.origin,
      'X-Title': 'AI Key Lab',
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
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith(':')) continue;
      
      if (trimmed.startsWith('data: ')) {
        const dataStr = trimmed.slice(6);
        if (dataStr === '[DONE]') return;
        
        try {
          const data = JSON.parse(dataStr);
          
          if (data.model && !data.model.includes('openrouter/free')) {
             yield { type: 'model_info', actualModel: data.model };
          }

          if (data.usage) {
            yield { type: 'usage', usage: data.usage };
          }

          const delta = data.choices?.[0]?.delta;
          if (delta) {
            if (delta.reasoning) yield { type: 'reasoning', text: delta.reasoning };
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
    if (!models.length) throw new Error('No models returned');
    
    const testModel = models.find(m => m.id.includes('meta-llama/llama-3-8b-instruct:free')) 
                   || models.find(m => m.isFree) 
                   || models[0];
                   
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: testModel.id, messages: [{ role: 'user', content: 'Say OK' }], max_tokens: 5 })
    });

    if (!res.ok) throw await parseErrorResponse(res);
    return { success: true, latency: Math.round(performance.now() - start), model: testModel.id };
  } catch (err) {
    return { success: false, latency: Math.round(performance.now() - start), error: err.message, type: err.type };
  }
}
