
```js
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

export const sb = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    storageKey: 'qrn_ds_auth',
  },
  db: { schema: 'public' },
  global: {
    headers: { 'x-application-name': 'qrn-ds' },
  },
});

let sessionPromise = null;

export function ensureSession() {
  if (sessionPromise) return sessionPromise;
  sessionPromise = (async () => {
    const { data, error } = await sb.auth.getSession();
    if (error) throw error;
    if (data?.session) return data.session;
    const { data: anon, error: anonErr } = await sb.auth.signInAnonymously();
    if (anonErr) {
      sessionPromise = null;
      throw anonErr;
    }
    return anon.session;
  })();
  return sessionPromise;
}

export function getUserId() {
  return sb.auth.getUser().then(({ data }) => data?.user?.id ?? null);
}

export function onAuthChange(handler) {
  const { data } = sb.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_OUT') sessionPromise = null;
    handler(event, session);
  });
  return () => data?.subscription?.unsubscribe?.();
}
