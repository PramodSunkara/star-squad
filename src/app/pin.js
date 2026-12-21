// The parent PIN is kept salted and hashed, never as typed.
// It is a child-gate, not real security: four digits can be guessed by anyone patient.

const ITERATIONS = 150_000;

const toBase64 = (bytes) => btoa(String.fromCharCode(...bytes));
const fromBase64 = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

async function hash(pin, salt, iterations) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256);
  return new Uint8Array(bits);
}

export async function makePin(pin) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return { salt: toBase64(salt), hash: toBase64(await hash(pin, salt, ITERATIONS)), iterations: ITERATIONS };
}

export async function checkPin(pin, stored) {
  if (!stored) return false;
  const want = fromBase64(stored.hash);
  const got = await hash(pin, fromBase64(stored.salt), stored.iterations);
  let diff = want.length ^ got.length;
  for (let i = 0; i < want.length; i += 1) diff |= want[i] ^ got[i];
  return diff === 0;
}
