import { getDb } from '@/lib/db';

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowSeconds: number
): RateLimitResult {
  const db = getDb();
  const now = Date.now();
  const row = db
    .prepare('SELECT count, window_start FROM rate_limits WHERE key = ?')
    .get(key) as { count: number; window_start: string } | undefined;

  if (!row) {
    db.prepare('INSERT INTO rate_limits (key, count, window_start) VALUES (?, 1, ?)').run(
      key,
      new Date(now).toISOString()
    );
    return { allowed: true, remaining: maxRequests - 1, retryAfterSeconds: 0 };
  }

  const windowStartMs = new Date(row.window_start).getTime();
  const elapsedSeconds = (now - windowStartMs) / 1000;

  if (elapsedSeconds >= windowSeconds) {
    db.prepare('UPDATE rate_limits SET count = 1, window_start = ? WHERE key = ?').run(
      new Date(now).toISOString(),
      key
    );
    return { allowed: true, remaining: maxRequests - 1, retryAfterSeconds: 0 };
  }

  if (row.count >= maxRequests) {
    const retryAfterSeconds = Math.max(1, Math.ceil(windowSeconds - elapsedSeconds));
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }

  db.prepare('UPDATE rate_limits SET count = count + 1 WHERE key = ?').run(key);
  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - (row.count + 1)),
    retryAfterSeconds: 0,
  };
}
