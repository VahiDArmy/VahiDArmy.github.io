/* AIFORGE — provider + model catalog.
   All endpoints are OpenAI-compatible unless `adapter` says otherwise.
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
    note: 'One key, every lab. Free models end in :free.',
    headers: { 'HTTP-Referer': 'https://vahidarmy.github.io/aiforge/', 'X-Title': 'AIFORGE Key Lab' },
    probeModel: 'meta-llama/llama-3.3-70b-instruct:free',
    models: [
      { id: 'meta-llama/llama-3.3-70b-instruct:free', name: 'Llama 3.3 70B', ctx: 131072, reasoning: false, vision: false, tools: true },
      { id: 'deepseek/deepseek-r1:free', name: 'DeepSeek R1', ctx: 163840, reasoning: true, vision: false, tools: false },
      { id: 'deepseek/deepseek-chat-v3-0324:free', name: 'DeepSeek V3', ctx: 163840, reasoning: false, vision: false, tools: true },
      { id: 'qwen/qwen3-235b-a22b:free', name: 'Qwen3 235B A22B', ctx: 131072, reasoning: true, vision: false, tools: true },
      { id: 'google/gemini-2.0-flash-exp:free', name: 'Gemini 2.0 Flash', ctx: 1048576, reasoning: false, vision: true, tools: true },
      { id: 'mistralai/mistral-small-3.2-24b-instruct:free', name: 'Mistral Small 3.2', ctx: 128000, reasoning: false, vision: true, tools: true },
      { id: 'microsoft/phi-4-reasoning:free', name: 'Phi-4 Reasoning', ctx: 32768, reasoning: true, vision: false, tools: false },
      { id: 'moonshotai/kimi-k2:free', name: 'Kimi K2', ctx: 131072, reasoning: false, vision: false, tools: true }
    ]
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
    note: 'Fastest tokens anywhere. Generous free tier.',
    probeModel: 'llama-3.1-8b-instant',
    models: [
      { id: 'llama-3.3-70b-versatile', name: 'Llama 3.3 70B', ctx: 131072, reasoning: false, vision: false, tools: true },
      { id: 'llama-3.1-8b-instant', name: 'Llama 3.1 8B', ctx: 131072, reasoning: false, vision: false, tools: true },
      { id: 'openai/gpt-oss-120b', name: 'GPT-OSS 120B', ctx: 131072, reasoning: true, vision: false, tools: true },
      { id: 'openai/gpt-oss-20b', name: 'GPT-OSS 20B', ctx: 131072, reasoning: true, vision: false, tools: true },
      { id: 'qwen/qwen3-32b', name: 'Qwen3 32B', ctx: 131072, reasoning: true, vision: false, tools: true },
      { id: 'moonshotai/kimi-k2-instruct', name: 'Kimi K2 Instruct', ctx: 131072, reasoning: false, vision: false, tools: true },
      { id: 'deepseek-r1-distill-llama-70b', name: 'R1 Distill 70B', ctx: 131072, reasoning: true, vision: false, tools: false }
    ]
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
    note: 'Native adapter. Huge context, native thinking budgets.',
    probeModel: 'gemini-2.5-flash-lite',
    models: [
      { id: 'gemini-2.5-flash', name: 'Gemini 2.5 Flash', ctx: 1048576, reasoning: true, vision: true, tools: true },
      { id: 'gemini-2.5-pro', name: 'Gemini 2.5 Pro', ctx: 1048576, reasoning: true, reasoningRequired: true, vision: true, tools: true },
      { id: 'gemini-2.5-flash-lite', name: 'Gemini 2.5 Flash Lite', ctx: 1048576, reasoning: false, vision: true, tools: true },
      { id: 'gemini-2.0-flash', name: 'Gemini 2.0 Flash', ctx: 1048576, reasoning: false, vision: true, tools: true },
      { id: 'gemini-2.0-flash-lite', name: 'Gemini 2.0 Flash Lite', ctx: 1048576, reasoning: false, vision: true, tools: false },
      { id: 'gemma-3-27b-it', name: 'Gemma 3 27B', ctx: 131072, reasoning: false, vision: true, tools: false }
    ]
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
    note: 'Wafer-scale inference, free developer tier.',
    probeModel: 'llama3.1-8b',
    models: [
      { id: 'llama-3.3-70b', name: 'Llama 3.3 70B', ctx: 131072, reasoning: false, vision: false, tools: true },
      { id: 'llama3.1-8b', name: 'Llama 3.1 8B', ctx: 131072, reasoning: false, vision: false, tools: true },
      { id: 'qwen-3-32b', name: 'Qwen3 32B', ctx: 131072, reasoning: true, vision: false, tools: true },
      { id: 'gpt-oss-120b', name: 'GPT-OSS 120B', ctx: 131072, reasoning: true, vision: false, tools: true }
    ]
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
    note: 'Free experimentation tier. Magistral always reasons.',
    probeModel: 'mistral-small-latest',
    models: [
      { id: 'mistral-small-latest', name: 'Mistral Small 3', ctx: 128000, reasoning: false, vision: true, tools: true },
      { id: 'mistral-large-latest', name: 'Mistral Large', ctx: 128000, reasoning: false, vision: false, tools: true },
      { id: 'magistral-small-latest', name: 'Magistral Small', ctx: 128000, reasoning: true, reasoningRequired: true, vision: false, tools: false },
      { id: 'magistral-medium-latest', name: 'Magistral Medium', ctx: 128000, reasoning: true, reasoningRequired: true, vision: false, tools: false },
      { id: 'codestral-latest', name: 'Codestral', ctx: 256000, reasoning: false, vision: false, tools: true },
      { id: 'pixtral-12b-2409', name: 'Pixtral 12B', ctx: 128000, reasoning: false, vision: true, tools: true }
    ]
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
    note: 'Free endpoints for several open models.',
    probeModel: 'meta-llama/Llama-3.3-70B-Instruct-Turbo-Free',
    models: [
      { id: 'meta-llama/Llama-3.3-70B-Instruct-Turbo-Free', name: 'Llama 3.3 70B Turbo', ctx: 131072, reasoning: false, vision: false, tools: true },
      { id: 'deepseek-ai/DeepSeek-R1-Distill-Llama-70B-free', name: 'R1 Distill 70B', ctx: 131072, reasoning: true, vision: false, tools: false },
      { id: 'meta-llama/Llama-Vision-Free', name: 'Llama Vision', ctx: 131072, reasoning: false, vision: true, tools: false },
      { id: 'Qwen/Qwen2.5-72B-Instruct-Turbo', name: 'Qwen2.5 72B', ctx: 32768, reasoning: false, vision: false, tools: true },
      { id: 'google/gemma-2-27b-it', name: 'Gemma 2 27B', ctx: 8192, reasoning: false, vision: false, tools: false }
    ]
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
    note: 'Reasoner exposes its chain of thought natively.',
    probeModel: 'deepseek-chat',
    models: [
      { id: 'deepseek-chat', name: 'DeepSeek V3', ctx: 65536, reasoning: false, vision: false, tools: true },
      { id: 'deepseek-reasoner', name: 'DeepSeek R1', ctx: 65536, reasoning: true, reasoningRequired: true, vision: false, tools: false }
    ]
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
    note: 'A PAT with models:read unlocks the catalog.',
    probeModel: 'openai/gpt-4.1-mini',
    models: [
      { id: 'openai/gpt-4.1-mini', name: 'GPT-4.1 mini', ctx: 1048576, reasoning: false, vision: true, tools: true },
      { id: 'openai/gpt-4o-mini', name: 'GPT-4o mini', ctx: 131072, reasoning: false, vision: true, tools: true },
      { id: 'meta/Llama-3.3-70B-Instruct', name: 'Llama 3.3 70B', ctx: 128000, reasoning: false, vision: false, tools: true },
      { id: 'mistral-ai/Mistral-Small-3.1', name: 'Mistral Small 3.1', ctx: 128000, reasoning: false, vision: true, tools: true },
      { id: 'deepseek/DeepSeek-R1', name: 'DeepSeek R1', ctx: 65536, reasoning: true, vision: false, tools: false },
      { id: 'microsoft/Phi-4-reasoning', name: 'Phi-4 Reasoning', ctx: 32768, reasoning: true, vision: false, tools: false }
    ]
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
    note: 'Serverless open models, $1 free credit.',
    probeModel: 'accounts/fireworks/models/llama-v3p3-70b-instruct',
    models: [
      { id: 'accounts/fireworks/models/llama-v3p3-70b-instruct', name: 'Llama 3.3 70B', ctx: 131072, reasoning: false, vision: false, tools: true },
      { id: 'accounts/fireworks/models/deepseek-r1', name: 'DeepSeek R1', ctx: 163840, reasoning: true, vision: false, tools: false },
      { id: 'accounts/fireworks/models/qwen3-235b-a22b', name: 'Qwen3 235B', ctx: 131072, reasoning: true, vision: false, tools: true },
      { id: 'accounts/fireworks/models/gpt-oss-120b', name: 'GPT-OSS 120B', ctx: 131072, reasoning: true, vision: false, tools: true }
    ]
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
    note: 'Cheap open inference with free credits on signup.',
    probeModel: 'meta-llama/Llama-3.3-70B-Instruct',
    models: [
      { id: 'meta-llama/Llama-3.3-70B-Instruct', name: 'Llama 3.3 70B', ctx: 131072, reasoning: false, vision: false, tools: true },
      { id: 'deepseek-ai/DeepSeek-R1', name: 'DeepSeek R1', ctx: 131072, reasoning: true, vision: false, tools: false },
      { id: 'Qwen/Qwen3-235B-A22B', name: 'Qwen3 235B', ctx: 131072, reasoning: true, vision: false, tools: true },
      { id: 'mistralai/Mistral-Small-3.1-24B-Instruct-2503', name: 'Mistral Small 3.1', ctx: 131072, reasoning: false, vision: true, tools: true }
    ]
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
    note: 'Free tier with fast Llama and R1 endpoints.',
    probeModel: 'Meta-Llama-3.3-70B-Instruct',
    models: [
      { id: 'Meta-Llama-3.3-70B-Instruct', name: 'Llama 3.3 70B', ctx: 131072, reasoning: false, vision: false, tools: true },
      { id: 'DeepSeek-R1', name: 'DeepSeek R1', ctx: 32768, reasoning: true, vision: false, tools: false },
      { id: 'Qwen3-32B', name: 'Qwen3 32B', ctx: 32768, reasoning: true, vision: false, tools: true },
      { id: 'Llama-4-Maverick-17B-128E-Instruct', name: 'Llama 4 Maverick', ctx: 131072, reasoning: false, vision: true, tools: true }
    ]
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
    note: 'EU-hosted open models, free trial credits.',
    probeModel: 'meta-llama/Llama-3.3-70B-Instruct',
    models: [
      { id: 'meta-llama/Llama-3.3-70B-Instruct', name: 'Llama 3.3 70B', ctx: 131072, reasoning: false, vision: false, tools: true },
      { id: 'deepseek-ai/DeepSeek-R1', name: 'DeepSeek R1', ctx: 131072, reasoning: true, vision: false, tools: false },
      { id: 'Qwen/Qwen3-235B-A22B', name: 'Qwen3 235B', ctx: 131072, reasoning: true, vision: false, tools: true },
      { id: 'openai/gpt-oss-120b', name: 'GPT-OSS 120B', ctx: 131072, reasoning: true, vision: false, tools: true }
    ]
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
    custom: true,
    probeModel: '',
    models: []
  }
];

export const MODELS = PROVIDERS.flatMap((p) =>
  p.models.map((m) => ({ ...m, provider: p.id, providerName: p.name, accent: p.accent }))
);

/* Model ids are not globally unique (several providers serve the same
   `openai/gpt-oss-120b`), so status keys are namespaced by provider.    */
export function modelKey(providerId, id) {
  return providerId + '::' + id;
}

export const MODEL_INDEX = (() => {
  const index = {};
  for (const m of MODELS) {
    if (!index[m.id]) index[m.id] = m;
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
  lastModel: { provider: 'groq', model: 'llama-3.3-70b-versatile' },
  customBaseUrl: 'https://api.openai.com/v1',
  customModels: '',
  customKeyName: 'custom'
};

export const EFFORTS = ['minimal', 'low', 'medium', 'high'];

export function getProvider(id) {
  return PROVIDERS.find((p) => p.id === id) || null;
}

export function providerModels(providerId) {
  return MODELS.filter((m) => m.provider === providerId);
}

export function modelById(id, providerId) {
  if (providerId) {
    const direct = MODEL_INDEX[providerId + '::' + id];
    if (direct) return direct;
  }
  return MODEL_INDEX[id] || null;
}
