import { parseErrorResponse, safeFetch } from './base.js';

export const id = 'openrouter';
export const name = 'OpenRouter';
export const baseUrl = 'https://openrouter.ai/api/v1';

export async function fetchModels(apiKey) {
  const res = await safeFetch(`${baseUrl}/models`, {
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

  const res = await safeFetch(`${baseUrl}/chat/completions`, {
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
          if (data.error) throw new Error(data.error.message || JSON.stringify(data.error));
          if (data.choices?.[0]?.error) throw new Error(data.choices[0].error.message || JSON.stringify(data.choices[0].error));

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
        } catch (e) {
           if (e.message && !e.message.includes('JSON')) throw e; 
        }
      }
    }
  }
}

export async function testKey(apiKey) {
  const start = performance.now();
  try {
    // 1. Fetch models to find a known valid free model ID
    const models = await fetchModels(apiKey);
    if (!models.length) throw new Error('No models returned from API');
    
    // 2. Filter for free text models (avoid vision-only models)
    const freeModels = models.filter(m => m.isFree && !m.id.includes('vision'));
    const testModel = freeModels.length > 0 ? freeModels[0].id : models[0].id;
    
    // 3. Hit the completions endpoint using the real model ID
    const res = await safeFetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: { 
        'Authorization': `Bearer ${apiKey}`, 
        'Content-Type': 'application/json',
        'HTTP-Referer': window.location.origin,
        'X-Title': 'AI Key Lab'
      },
      body: JSON.stringify({ 
        model: testModel, 
        messages: [{ role: 'user', content: 'Say OK' }], 
        max_tokens: 5,
        stream: false
      })
    });

    if (!res.ok) throw await parseErrorResponse(res);

    const data = await res.json();
    if (data.error) throw new Error(data.error.message || 'Provider returned error');
    if (data.choices?.[0]?.error) throw new Error(data.choices[0].error.message || 'Provider returned error');

    return { success: true, latency: Math.round(performance.now() - start), model: data.model || testModel };
  } catch (err) {
    return { success: false, latency: Math.round(performance.now() - start), error: err.message, type: err.type || 'provider_error' };
  }
}
