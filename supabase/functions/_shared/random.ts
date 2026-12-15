// Kode lisensi memakai CSPRNG (crypto.getRandomValues), bukan Math.random.
const CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
const LIMIT = Math.floor(4294967296 / CHARS.length) * CHARS.length;

export function randomGroup(): string {
  let out = "";
  while (out.length < 4) {
    const n = crypto.getRandomValues(new Uint32Array(1))[0];
    // Rejection sampling supaya distribusinya tidak bias modulo.
    if (n < LIMIT) out += CHARS[n % CHARS.length];
  }
  return out;
}
