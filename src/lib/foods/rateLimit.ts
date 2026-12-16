/** Sliding-window limiter: at most `limit` calls per `windowMs`. Keeps OFF within its published limits. */
export class RateLimiter {
  private readonly times: number[] = [];

  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
    private readonly now: () => number = () => Date.now(),
  ) {}

  /** Milliseconds until the next call is allowed (0 = allowed now). */
  waitMs(): number {
    const t = this.now();
    while (this.times.length > 0 && t - (this.times[0] as number) >= this.windowMs)
      this.times.shift();
    if (this.times.length < this.limit) return 0;
    if (this.times.length === 0) return this.windowMs; // limit 0: never allowed
    return this.windowMs - (t - (this.times[0] as number));
  }

  /** Records a call if allowed. Returns false when the limit is reached. */
  tryTake(): boolean {
    if (this.waitMs() > 0) return false;
    this.times.push(this.now());
    return true;
  }
}

// docs/DATA_SOURCES.md §1: 15 product requests and 10 searches per minute
export const offProductLimiter = new RateLimiter(15, 60_000);
export const offSearchLimiter = new RateLimiter(10, 60_000);
