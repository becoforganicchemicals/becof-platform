// Temporary passwords for approved distributors. Math.random() is predictable,
// so these use the browser's cryptographic generator instead.
// 32 characters, without the look-alikes 0/O and 1/I, so a password read out
// over the phone is typed correctly. 256 is a multiple of 32, so every
// character is equally likely.
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generateTempPassword(length = 10): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = "";
  for (const b of bytes) out += ALPHABET[b % ALPHABET.length];
  return `Becof@${out}`;
}
