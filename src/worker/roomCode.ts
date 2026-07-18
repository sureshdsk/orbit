/**
 * 6-digit room code allocation. Codes are the Durable Object name, so they
 * must be short, shareable, and collide-checked against existing rooms. A
 * 6-digit space (1M codes) leaves comfortable headroom over the 10k ceiling
 * of a 4-digit scheme.
 */

/** Generate a random zero-padded 6-digit numeric code like "042137". */
export function roomCode(): string {
  const n = crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000;
  return String(n).padStart(6, "0");
}

/**
 * Try up to `maxAttempts` codes, returning the first that `create` accepts.
 * `create` is the DO's atomic check-and-insert (it returns false if the room
 * already exists); retrying in the Worker avoids a global code registry.
 */
export async function allocateRoomCode(
  create: (code: string) => Promise<boolean>,
  maxAttempts = 8,
): Promise<string | null> {
  for (let i = 0; i < maxAttempts; i++) {
    const code = roomCode();
    if (await create(code)) return code;
  }
  return null;
}
