/* =========================================================================
   config.js — the only place that knows where things live
   ========================================================================= */

export const CONFIG = {
  appName: 'قرآن کریم',

  // Supabase project. The URL is public; the publishable key is a *client* key
  // and is never committed by the agent. Paste it below if you want it baked
  // into the deployed build, or leave blank and enter it once in
  // «تنظیمات → اتصال» (it is then kept in this browser's localStorage only).
  supabaseUrl: 'https://woeaiehftthdmkoaqubf.supabase.co',
  supabaseKey: '',

  openRouterUrl: 'https://openrouter.ai/api/v1',

  contentBase: 'content/',

  storagePrefix: 'qrn.',
  tableModels: 'ai_models',
  tableMeanings: 'qrn_fb_word_meanings'
};

export const SUPABASE_CDN = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
