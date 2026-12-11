import type { RateSnapshot } from "./types.ts";

export interface RateLimiterOptions {
    /** Requests/minute we pace ourselves at (e.g. 25). */
    targetPerMinute: number;
    /** Stripe's actual limit (e.g. 50); reported to the client, not enforced directly (targetPerMinute already sits below it). */
    hardCapPerMinute: number;
    /** Floor we won't back off below, so a job doesn't grind to a near-halt. */
    minTargetPerMinute?: number;
}

/**
 * Paces requests to ~targetPerMinute by handing out evenly-spaced time slots,
 * regardless of how many concurrent workers are calling acquire(). On a 429
 * from Stripe, call reportRateLimited() to back off (lower the target rate
 * and add a short cooldown) - the next acquire() calls will simply wait longer.
 */
export class RateLimiter {
    private targetPerMinute: number;
    private readonly hardCapPerMinute: number;
    private readonly minTargetPerMinute: number;
    private nextSlot = 0;
    private gate: Promise<void> = Promise.resolve();
    private history: number[] = [];

    constructor(opts: RateLimiterOptions) {
        this.targetPerMinute = opts.targetPerMinute;
        this.hardCapPerMinute = opts.hardCapPerMinute;
        this.minTargetPerMinute = opts.minTargetPerMinute ?? 5;
    }

    // Resolves once it's this caller's turn to send a request. Safe to call
    // from multiple concurrent workers - slots are reserved serially so two
    // callers never get the same (or an out-of-order) slot.
    acquire(): Promise<void> {
        const previousGate = this.gate;
        let release!: () => void;
        this.gate = new Promise((resolve) => {
            release = resolve;
        });

        return previousGate.then(async () => {
            const intervalMs = 60_000 / this.targetPerMinute;
            const now = Date.now();
            const slot = Math.max(now, this.nextSlot);
            this.nextSlot = slot + intervalMs;
            const wait = slot - now;
            release();

            if (wait > 0) {
                await sleep(wait);
            }

            this.history.push(Date.now());
            this.pruneHistory();
        });
    }

    reportRateLimited(): void {
        this.targetPerMinute = Math.max(this.minTargetPerMinute, this.targetPerMinute * 0.6);
        // Also force an immediate cooldown so in-flight callers don't pile back on right away.
        this.nextSlot = Math.max(this.nextSlot, Date.now() + 5_000);
    }

    getSnapshot(): RateSnapshot {
        this.pruneHistory();
        return {
            currentPerMinute: this.history.length,
            targetPerMinute: Math.round(this.targetPerMinute),
            hardCapPerMinute: this.hardCapPerMinute,
        };
    }

    private pruneHistory(): void {
        const cutoff = Date.now() - 60_000;
        while (this.history.length && this.history[0] < cutoff) {
            this.history.shift();
        }
    }
}

function sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
}
