// Draw an unbiased rank, retaining all bits even for spaces larger than 2^53.
export function randomBelow(size) {
  if (size === 1n) return 0n;
  const bits = (size - 1n).toString(2).length;
  const bytes = new Uint8Array(Math.ceil(bits / 8));
  for (;;) {
    globalThis.crypto.getRandomValues(bytes);
    bytes[0] &= 255 >>> (8 * bytes.length - bits);
    let rank = 0n;
    for (const byte of bytes) rank = (rank << 8n) | BigInt(byte);
    if (rank < size) return rank;
  }
}
