export interface RateLimit {
  max: number;
  windowMs: number;
}

export interface RateLimiterOptions {
  limits: RateLimit[];
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
}

export const DEV_KEY_LIMITS: RateLimit[] = [
  { max: 20, windowMs: 1_000 },
  { max: 100, windowMs: 120_000 },
];

export function createAbortError(signal?: AbortSignal): Error {
  if (signal?.reason instanceof Error && signal.reason.name === "AbortError") return signal.reason;
  const err = new Error("Aborted");
  err.name = "AbortError";
  return err;
}

export function isAbortError(err: unknown): boolean {
  return err instanceof Error && err.name === "AbortError";
}

export class RateLimiter {
  private readonly limits: RateLimit[];
  private readonly now: () => number;
  private readonly customSleep?: (ms: number) => Promise<void>;
  private readonly timestamps: number[] = [];
  private queue: Promise<void> = Promise.resolve();
  private blockedUntil = 0;

  constructor(options: RateLimiterOptions) {
    this.limits = options.limits;
    this.now = options.now ?? Date.now;
    this.customSleep = options.sleep;
  }

  blockFor(ms: number): void {
    this.blockedUntil = Math.max(this.blockedUntil, this.now() + ms);
  }

  acquire(signal?: AbortSignal): Promise<void> {
    if (signal?.aborted) {
      return Promise.reject(createAbortError(signal));
    }
    const turn = this.queue.then(() => this.waitForSlot(signal));
    this.queue = turn.catch(() => undefined);
    if (!signal) return turn;

    return new Promise<void>((resolve, reject) => {
      const onAbort = () => reject(createAbortError(signal));
      signal.addEventListener("abort", onAbort, { once: true });
      turn.then(
        () => {
          signal.removeEventListener("abort", onAbort);
          resolve();
        },
        (err) => {
          signal.removeEventListener("abort", onAbort);
          reject(err);
        },
      );
    });
  }

  private sleepAbortable(ms: number, signal?: AbortSignal): Promise<void> {
    if (signal?.aborted) {
      return Promise.reject(createAbortError(signal));
    }
    if (this.customSleep) {
      if (!signal) return this.customSleep(ms);
      return new Promise<void>((resolve, reject) => {
        let settled = false;
        const onAbort = () => {
          if (settled) return;
          settled = true;
          reject(createAbortError(signal));
        };
        signal.addEventListener("abort", onAbort, { once: true });
        this.customSleep!(ms).then(
          () => {
            if (settled) return;
            settled = true;
            signal.removeEventListener("abort", onAbort);
            resolve();
          },
          (err) => {
            if (settled) return;
            settled = true;
            signal.removeEventListener("abort", onAbort);
            reject(err);
          },
        );
      });
    }
    return new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        signal?.removeEventListener("abort", onAbort);
        resolve();
      }, ms);
      const onAbort = () => {
        clearTimeout(timer);
        reject(createAbortError(signal));
      };
      signal?.addEventListener("abort", onAbort, { once: true });
    });
  }

  private async waitForSlot(signal?: AbortSignal): Promise<void> {
    for (;;) {
      if (signal?.aborted) {
        throw createAbortError(signal);
      }
      const now = this.now();
      const longest = Math.max(...this.limits.map((l) => l.windowMs));
      while (this.timestamps.length > 0 && now - this.timestamps[0]! >= longest) {
        this.timestamps.shift();
      }

      let waitMs = Math.max(0, this.blockedUntil - now);
      for (const { max, windowMs } of this.limits) {
        const inWindow = this.timestamps.filter((t) => now - t < windowMs);
        if (inWindow.length >= max) {
          const oldest = inWindow[0]!;
          waitMs = Math.max(waitMs, oldest + windowMs - now);
        }
      }

      if (waitMs <= 0) {
        if (signal?.aborted) {
          throw createAbortError(signal);
        }
        this.timestamps.push(now);
        return;
      }
      await this.sleepAbortable(waitMs, signal);
    }
  }
}
