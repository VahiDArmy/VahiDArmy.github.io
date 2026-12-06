/* AI Key Lab — vault crypto
   - Derives an AES-GCM 256 key from a passphrase via PBKDF2-SHA-256.
   - Uses 310,000 iterations (OWASP 2026 recommendation).
   - Random 16-byte salt per vault, stored in settings.
   - Random 12-byte IV per encryption; IV is stored alongside ciphertext.
   - Verifier: a known plaintext encrypted with the derived key; used to
     validate the passphrase without storing the passphrase.
   - Derived key lives only in this module's memory and is zeroed on lock.

   Format for encrypted payload:
   {
     v: 1,
     iv: "<base64>",
     ct: "<base64>",   // ciphertext + auth tag (AES-GCM appends tag)
   }
*/

const ITERATIONS = 310_000;
const SALT_BYTES = 16;
const IV_BYTES = 12;
const KEY_BITS = 256;
const VERIFIER_PLAINTEXT = 'ai-key-lab-vault-v1';

const encoder = new TextEncoder();
const decoder = new TextDecoder();

/* ------------------------------------------------------------------ */
/* State                                                               */
/* ------------------------------------------------------------------ */
let derivedKey = null;       // CryptoKey | null
let currentSaltB64 = null;   // string | null
let unlockedAt = 0;

/* ------------------------------------------------------------------ */
/* Base64 helpers                                                      */
/* ------------------------------------------------------------------ */
export function bufToB64(buf) {
  const bytes = new Uint8Array(buf);
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

export function b64ToBuf(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}

function randomBytes(n) {
  return crypto.getRandomValues(new Uint8Array(n));
}

/* ------------------------------------------------------------------ */
/* Key derivation                                                      */
/* ------------------------------------------------------------------ */
async function deriveKeyFromPassphrase(passphrase, saltB64) {
  const salt = new Uint8Array(b64ToBuf(saltB64));
  const baseKey = await crypto.subtle.importKey(
    'raw',
    encoder.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  );

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt,
      iterations: ITERATIONS,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: KEY_BITS },
    false, // non-extractable
    ['encrypt', 'decrypt']
  );
}

/* ------------------------------------------------------------------ */
/* Low-level encrypt / decrypt with the in-memory key                  */
/* ------------------------------------------------------------------ */
async function encryptWithKey(plaintext) {
  if (!derivedKey) throw new Error('Vault is locked');
  const iv = randomBytes(IV_BYTES);
  const ct = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    derivedKey,
    encoder.encode(plaintext)
  );
  return {
    v: 1,
    iv: bufToB64(iv),
    ct: bufToB64(ct),
  };
}

async function decryptWithKey(payload) {
  if (!derivedKey) throw new Error('Vault is locked');
  if (!payload || payload.v !== 1) throw new Error('Unsupported payload format');
  const iv = new Uint8Array(b64ToBuf(payload.iv));
  const ct = b64ToBuf(payload.ct);
  const pt = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv },
    derivedKey,
    ct
  );
  return decoder.decode(pt);
}

/* ------------------------------------------------------------------ */
/* Public API                                                          */
/* ------------------------------------------------------------------ */

/** Generate a fresh random salt for a new vault. Returns base64 string. */
export function generateSalt() {
  return bufToB64(randomBytes(SALT_BYTES));
}

/**
 * Create a new vault: derive key from passphrase + salt, encrypt verifier.
 * Returns { salt, verifier } ready to be stored in settings.
 * Leaves the vault unlocked (derivedKey in memory).
 */
export async function createVault(passphrase) {
  if (!passphrase || passphrase.length < 8) {
    throw new Error('Passphrase must be at least 8 characters');
  }
  const salt = generateSalt();
  const key = await deriveKeyFromPassphrase(passphrase, salt);
  derivedKey = key;
  currentSaltB64 = salt;
  unlockedAt = Date.now();

  const verifier = await encryptWithKey(VERIFIER_PLAINTEXT);

  return { salt, verifier };
}

/**
 * Unlock an existing vault.
 * @param {string} passphrase
 * @param {string} saltB64
 * @param {{v:number, iv:string, ct:string}} verifier
 * @returns {Promise<boolean>} true if passphrase is correct
 */
export async function unlockVault(passphrase, saltB64, verifier) {
  const key = await deriveKeyFromPassphrase(passphrase, saltB64);
  const prevKey = derivedKey;
  derivedKey = key;

  try {
    const pt = await decryptWithKey(verifier);
    if (pt !== VERIFIER_PLAINTEXT) throw new Error('Invalid verifier');
    currentSaltB64 = saltB64;
    unlockedAt = Date.now();
    return true;
  } catch {
    derivedKey = prevKey;
    return false;
  }
}

/** Lock the vault: discard the derived key from memory. */
export function lockVault() {
  derivedKey = null;
  currentSaltB64 = null;
  unlockedAt = 0;
}

/** Whether the vault is currently unlocked in this session. */
export function isUnlocked() {
  return derivedKey !== null;
}

/** Timestamp of last unlock (0 if never). */
export function getUnlockedAt() {
  return unlockedAt;
}

/** Encrypt an arbitrary string with the active vault key. */
export async function encryptString(plaintext) {
  return encryptWithKey(plaintext);
}

/** Decrypt an arbitrary encrypted payload with the active vault key. */
export async function decryptString(payload) {
  return decryptWithKey(payload);
}

/** Convenience: encrypt a JSON object. */
export async function encryptJSON(obj) {
  return encryptWithKey(JSON.stringify(obj));
}

/** Convenience: decrypt to a JSON object. */
export async function decryptJSON(payload) {
  return JSON.parse(await decryptWithKey(payload));
}

/* ------------------------------------------------------------------ */
/* Password strength (for UI hints; not security-critical)            */
/* ------------------------------------------------------------------ */
export function passphraseStrength(passphrase) {
  if (!passphrase) return { score: 0, label: 'Empty' };
  let score = 0;
  if (passphrase.length >= 8) score++;
  if (passphrase.length >= 12) score++;
  if (passphrase.length >= 16) score++;
  if (/[a-z]/.test(passphrase) && /[A-Z]/.test(passphrase)) score++;
  if (/\d/.test(passphrase)) score++;
  if (/[^a-zA-Z0-9]/.test(passphrase)) score++;

  const labels = ['Very weak', 'Weak', 'Fair', 'Good', 'Strong', 'Very strong', 'Excellent'];
  return { score, label: labels[Math.min(score, labels.length - 1)] };
}
