
```sql
-- Seed AI models (idempotent)

insert into public.ai_models (slug, label, provider, context_length, is_free, enabled, notes) values
  ('openrouter/free',                                    'Auto (free router)',       'OpenRouter',  null,     true, true, 'روتر خودکار مدل‌های رایگان'),
  ('deepseek/deepseek-chat-v3-0324:free',                'DeepSeek V3',              'DeepSeek',    64000,    true, true, null),
  ('deepseek/deepseek-r1:free',                          'DeepSeek R1',              'DeepSeek',    64000,    true, true, null),
  ('deepseek/deepseek-r1-distill-llama-70b:free',        'DeepSeek R1 Distill 70B',  'DeepSeek',    64000,    true, true, null),
  ('meta-llama/llama-3.3-70b-instruct:free',             'Llama 3.3 70B',            'Meta',        131072,   true, true, null),
  ('meta-llama/llama-3.2-3b-instruct:free',              'Llama 3.2 3B',             'Meta',        131072,   true, true, null),
  ('google/gemini-2.0-flash-exp:free',                   'Gemini 2.0 Flash',         'Google',      1048576,  true, true, null),
  ('google/gemma-3-27b-it:free',                         'Gemma 3 27B',              'Google',      96000,    true, true, null),
  ('qwen/qwen-2.5-72b-instruct:free',                    'Qwen 2.5 72B',             'Qwen',        32768,    true, true, null),
  ('qwen/qwq-32b:free',                                  'QwQ 32B',                  'Qwen',        32768,    true, true, null),
  ('mistralai/mistral-small-24b-instruct-2501:free',     'Mistral Small 24B',        'Mistral',     32768,    true, true, null),
  ('nvidia/llama-3.1-nemotron-70b-instruct:free',        'Nemotron 70B',             'NVIDIA',      131072,   true, true, null),
  ('microsoft/phi-4-reasoning:free',                     'Phi-4 Reasoning',          'Microsoft',   32768,    true, true, null)
on conflict (slug) do nothing;
