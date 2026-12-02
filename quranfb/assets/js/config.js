/**
 * config.js — static configuration.
 *
 * The Supabase key below is the *publishable* (anon) key: it is designed to be
 * shipped in public clients and is protected by row level security. Never put a
 * service-role key in this file.
 */

export const CONFIG = {
  supabase: {
    url: 'https://kehylspimkjheqlsvepd.supabase.co',
    key: 'sb_publishable__KcpgRwSLxHi3OpcQCghMQ_n_JpfGxI',
  },
  tables: {
    wordHistory: 'qrn_fb_word_history',
    aiModels: 'ai_models',
  },
  content: {
    index: 'content/index.json',
    surah: (n) => `content/${n}.json`,
  },
  openrouter: {
    base: 'https://openrouter.ai/api/v1',
    models: 'https://openrouter.ai/api/v1/models',
    referer: 'https://github.com/',
    title: 'Quran Reader — Persian Word Meanings',
  },
  translationName: 'آیتی',
};

export const SCHEMA_HINT =
  'جدول‌های Supabase ساخته نشده‌اند. فایل tools/schema.sql را در SQL Editor پروژه اجرا کنید.';
