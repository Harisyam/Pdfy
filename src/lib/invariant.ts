export function invariant(cond: unknown, message?: string): asserts cond {
  if (!cond) throw new Error(`Invariant failed${message ? `: ${message}` : ''}`);
}

export function assertNever(x: never, message?: string): never {
  throw new Error(`Unreachable${message ? `: ${message}` : ''} — got ${JSON.stringify(x)}`);
}
