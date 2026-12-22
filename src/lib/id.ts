/** Short random id. Works on insecure origins (phones on a LAN IP), unlike crypto.randomUUID. */
export function createId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
}
