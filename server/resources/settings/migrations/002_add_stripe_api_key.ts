import type { PoolClient } from "pg";
import { SETTING_DEFINITIONS } from "../settingDefinitions.ts";

export const id = "002_add_stripe_api_key";

export async function up(client: PoolClient): Promise<void> {
    const def = SETTING_DEFINITIONS.find((d) => d.key === "STRIPE_API_KEY");
    if (!def) return;

    const envValue = process.env[def.envVar];
    const value = envValue !== undefined && envValue !== "" ? envValue : def.defaultValue;

    await client.query(
        `INSERT INTO settings (key, secure, value)
         VALUES ($1, $2, $3::jsonb)
         ON CONFLICT (key) DO NOTHING`,
        [def.key, def.secure, JSON.stringify(value)]
    );
}
