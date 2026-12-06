/* AI Key Lab — Google Gemini Adapter
   Handles native Google AI Studio API endpoints and thinking configs.
   Filters out non-text models (TTS, embeddings, etc.) from the chat list.
*/

import { parseErrorResponse } from './base.js';

export const id = 'gemini';
export const name = 'Google Gemini';
export const baseUrl = 'https://generativelanguage.googleapis.com/v1beta';

export async function fetchModels(apiKey) {
  const res = await fetch(`${baseUrl}/models?key=${apiKey}`);
  if (!res.ok) throw await parseErrorResponse(res);
  
  const data = await res.json();
  return data.models
    .filter(m => {
      // Must support generateContent
      if (!m.supportedGenerationMethods?.includes('generateContent')) return false;
      
      const modelId = m.name.toLowerCase();
      
      // Exclude TTS, embedding, and image-specific models
      if (modelId.includes('tts')) return false;
      if (modelId.includes('embedding')) return false;
      if (modelId.includes('aqa')) return false;
      if (modelId.includes('imagen')) return false;
      
      return true;
    })
    .map(m => ({
      id: m.name.replace('models/', ''),
      name: m.displayName || m.name.replace('models/', ''),
      contextLength: m.inputTokenLimit || 8192,
      reasoning: {
        supported: m.name.includes('thinking') || m.name.includes('gemini-2.0') || m.name.includes('gemini-2.5'),
        mandatory: false,
        supportsEffort: false
      },
      isFree: true
    }));
}

export async function* chatStream(apiKey, { model, messages, reasoningEnabled = true }) {
  // Convert standard OpenAI messages to Gemini format
  const contents = messages.map(m => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content }]
  }));

  const payload = { contents };
  
  // Gemini thinking / reasoning support
  if (reasoningEnabled && (model.includes('thinking') || model.includes('gemini-2.5'))) {
    payload.generationConfig = { thinkingConfig: { includeThoughts: true } };
  }

  const res = await fetch(`${baseUrl}/models/${model}:streamGenerateContent?key=${apiKey}&alt=sse`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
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
        try {
          const data = JSON.parse(line.slice(6));
          
          if (data.usageMetadata) {
            yield { 
              type: 'usage', 
              usage: { 
                prompt_tokens: data.usageMetadata.promptTokenCount, 
                completion_tokens: data.usageMetadata.candidatesTokenCount 
              } 
            };
          }

          const parts = data.candidates?.[0]?.content?.parts;
          if (parts) {
             for (const part of parts) {
               if (part.thought) {
                 yield { type: 'reasoning', text: part.text };
               } else if (part.text) {
                 yield { type: 'content', text: part.text };
               }
             }
          }
        } catch (e) { /* ignore partial json */ }
      }
    }
  }
}

export async function testKey(apiKey) {
  const start = performance.now();
  try {
    const models = await fetchModels(apiKey);
    
    // Prioritize known fast, text-capable models for testing
    const testModel = models.find(m => m.id === 'gemini-1.5-flash')
                   || models.find(m => m.id === 'gemini-2.0-flash')
                   || models.find(m => m.id.includes('flash'))
                   || models[0];
                   
    if (!testModel) throw new Error('No suitable text models found for this API key.');

    const res = await fetch(`${baseUrl}/models/${testModel.id}:generateContent?key=${apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: 'Say OK' }] }],
        generationConfig: { maxOutputTokens: 5 }
      })
    });

    if (!res.ok) throw await parseErrorResponse(res);
    
    return { success: true, latency: Math.round(performance.now() - start), model: testModel.id };
  } catch (err) {
    return { success: false, latency: Math.round(performance.now() - start), error: err.message, type: err.type };
  }
}
