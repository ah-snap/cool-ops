import Stripe from "stripe";
import { getSettingValue } from "./settingsStore.ts";

let cachedClient: Stripe | null = null;
let cachedKey: string | null = null;

// Cached per API key so a Settings page edit takes effect on the next
// request without a server restart (mirrors getSettingValue's read-through
// behavior elsewhere in the app).
export async function getStripeClient(): Promise<Stripe> {
    const apiKey = await getSettingValue("STRIPE_API_KEY");
    if (!apiKey) {
        throw new Error("STRIPE_API_KEY setting is not configured");
    }

    if (!cachedClient || cachedKey !== apiKey) {
        cachedClient = new Stripe(apiKey);
        cachedKey = apiKey;
    }

    return cachedClient;
}

export function isStripeRateLimitError(err: unknown): boolean {
    if (!err || typeof err !== "object") return false;
    const e = err as { type?: string; statusCode?: number; code?: string };
    return e.type === "StripeRateLimitError" || e.statusCode === 429 || e.code === "rate_limit";
}
