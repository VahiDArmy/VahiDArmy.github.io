/* AIFORGE — provider catalog.
   No model list ships with this app. Each provider's live /models list is
   fetched with a saved key, stored locally, and committed to db.json.
   The only preset is OpenRouter's free router: a real model id that needs
   no catalog and reports which free model answered each request.
   `reasoningMode` decides how the reasoning toggle is transmitted:
     effort     -> body.reasoning_effort
     openrouter -> body.reasoning = { effort }
     native     -> adapter-specific (Gemini thinkingConfig)
     none       -> model reasons on its own, no request field           */

export const PROVIDERS = [
  {
    id: 'openrouter',
    name: 'OpenRouter',
    mark: 'OR',
    accent: '#8b5cf6',
    adapter: 'openai',
    baseUrl: 'https://openrouter.ai/api/v1',
    reasoningMode: 'openrouter',
    docs: 'https://openrouter.ai/settings/keys',
    keyHint: 'sk-or-v1-…',
    note: 'Fetches free models only. The free router always works.',
    headers: { 'HTTP-Referer': 'https://vahidarmy.github.io/aiforge/', 'X-Title': 'AIFORGE Key Lab' }
  },
  {
    id: 'groq',
    name: 'Groq',
    mark: 'GQ',
    accent: '#f97316',
    adapter: 'openai',
    baseUrl: 'https://api.groq.com/openai/v1',
    reasoningMode: 'effort',
    docs: 'https://console.groq.com/keys',
    keyHint: 'gsk_…',
    note: 'Fastest tokens anywhere. Generous free tier.'
  },
  {
    id: 'gemini',
    name: 'Google Gemini',
    mark: 'GM',
    accent: '#3b82f6',
    adapter: 'gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    reasoningMode: 'native',
    docs: 'https://aistudio.google.com/app/apikey',
    keyHint: 'AIza…',
    note: 'Native adapter. Huge context, native thinking budgets.'
  },
  {
    id: 'cerebras',
    name: 'Cerebras',
    mark: 'CB',
    accent: '#22d3ee',
    adapter: 'openai',
    baseUrl: 'https://api.cerebras.ai/v1',
    reasoningMode: 'effort',
    docs: 'https://cloud.cerebras.ai',
    keyHint: 'csk-…',
    note: 'Wafer-scale inference, free developer tier.'
  },
  {
    id: 'mistral',
    name: 'Mistral',
    mark: 'MI',
    accent: '#f59e0b',
    adapter: 'openai',
    baseUrl: 'https://api.mistral.ai/v1',
    reasoningMode: 'none',
    docs: 'https://console.mistral.ai/api-keys',
    keyHint: '…',
    note: 'Free experimentation tier.'
  },
  {
    id: 'together',
    name: 'Together AI',
    mark: 'TG',
    accent: '#10b981',
    adapter: 'openai',
    baseUrl: 'https://api.together.xyz/v1',
    reasoningMode: 'none',
    docs: 'https://api.together.ai/settings/api-keys',
    keyHint: '…',
    note: 'Free endpoints for several open models.'
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    mark: 'DS',
    accent: '#4f46e5',
    adapter: 'openai',
    baseUrl: 'https://api.deepseek.com/v1',
    reasoningMode: 'none',
    docs: 'https://platform.deepseek.com/api_keys',
    keyHint: 'sk-…',
    note: 'Reasoner exposes its chain of thought natively.'
  },
  {
    id: 'github',
    name: 'GitHub Models',
    mark: 'GH',
    accent: '#9ca3af',
    adapter: 'openai',
    baseUrl: 'https://models.github.ai/inference',
    reasoningMode: 'effort',
    docs: 'https://github.com/settings/tokens',
    keyHint: 'ghp_… / github_pat_…',
    note: 'A PAT with models:read unlocks the catalog.'
  },
  {
    id: 'fireworks',
    name: 'Fireworks',
    mark: 'FW',
    accent: '#ec4899',
    adapter: 'openai',
    baseUrl: 'https://api.fireworks.ai/inference/v1',
    reasoningMode: 'effort',
    docs: 'https://fireworks.ai/account/api-keys',
    keyHint: 'fw_…',
    note: 'Serverless open models, $1 free credit.'
  },
  {
    id: 'hyperbolic',
    name: 'Hyperbolic',
    mark: 'HY',
    accent: '#14b8a6',
    adapter: 'openai',
    baseUrl: 'https://api.hyperbolic.xyz/v1',
    reasoningMode: 'none',
    docs: 'https://app.hyperbolic.xyz/settings',
    keyHint: '…',
    note: 'Cheap open inference with free credits on signup.'
  },
  {
    id: 'sambanova',
    name: 'SambaNova',
    mark: 'SN',
    accent: '#e11d48',
    adapter: 'openai',
    baseUrl: 'https://api.sambanova.ai/v1',
    reasoningMode: 'none',
    docs: 'https://cloud.sambanova.ai/apis',
    keyHint: '…',
    note: 'Free tier with fast Llama and R1 endpoints.'
  },
  {
    id: 'nebius',
    name: 'Nebius',
    mark: 'NB',
    accent: '#0ea5e9',
    adapter: 'openai',
    baseUrl: 'https://api.studio.nebius.ai/v1',
    reasoningMode: 'effort',
    docs: 'https://studio.nebius.com/settings/api-keys',
    keyHint: '…',
    note: 'EU-hosted open models, free trial credits.'
  },
  {
    id: 'custom',
    name: 'Custom endpoint',
    mark: '++',
    accent: '#a3e635',
    adapter: 'openai',
    baseUrl: '',
    reasoningMode: 'effort',
    docs: '',
    keyHint: 'any bearer token',
    note: 'Any OpenAI-compatible base URL and model list.',
    custom: true
  }
];

/* Deliberate preset: OpenRouter's free router. Sending model
   `openrouter/free` makes OpenRouter pick an available free model and
   name it in the response `model` field; the chat then continues with
   that model. Everything else comes from each provider's live list.  */
export const PRESET_MODELS = [
  {
    id: 'openrouter/free',
    name: 'Free Router',
    ctx: 200000,
    reasoning: true,
    vision: false,
    tools: true,
    provider: 'openrouter',
    providerName: 'OpenRouter',
    accent: '#8b5cf6',
    router: true,
    note: 'OpenRouter picks a free model per request; chat continues with the one that answered.'
  }
];

export const MODELS = PRESET_MODELS;

/* Model ids are not globally unique (several providers serve the same
   `gpt-oss-120b`), so status keys are namespaced by provider.    */
export function modelKey(providerId, id) {
  return providerId + '::' + id;
}

export const MODEL_INDEX = (() => {
  const index = {};
  for (const m of PRESET_MODELS) {
    index[m.id] = m;
    index[m.provider + '::' + m.id] = m;
  }
  return index;
})();

export const DEFAULT_SETTINGS = {
  theme: 'dark',
  reasoning: true,
  effort: 'medium',
  temperature: 0.7,
  maxTokens: 900,
  systemPrompt: 'You are AIFORGE, a precise and useful assistant. Answer clearly and use markdown when it helps.',
  concurrency: 2,
  timeout: 20,
  deepProbe: true,
  streaming: true,
  autoSync: true,
  showReasoning: true,
  lastModel: { provider: 'openrouter', model: 'openrouter/free' },
  customBaseUrl: 'https://api.openai.com/v1',
  customModels: '',
  customKeyName: 'custom'
};

export const EFFORTS = ['minimal', 'low', 'medium', 'high'];

export function getProvider(id) {
  return PROVIDERS.find((p) => p.id === id) || null;
}

export function providerModels(providerId) {
  return PRESET_MODELS.filter((m) => m.provider === providerId);
}

export function modelById(id, providerId) {
  if (providerId) {
    const direct = MODEL_INDEX[providerId + '::' + id];
    if (direct) return direct;
  }
  return MODEL_INDEX[id] || null;
}
