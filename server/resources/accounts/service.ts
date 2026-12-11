import * as repository from "./repository.js"
import * as security16 from "../../common/security16.js";
import type { AccountPatch, ConnectTier, CreateLegacyAccountResultRow } from "./dtos.js";
import { CONNECT_TIER_VALUES } from "./dtos.js";

export async function createLegacyAccount({ accountName, email }: { accountName: string; email: string; }): Promise<CreateLegacyAccountResultRow[]> {
    return security16.withPool(() => repository.createLegacyAccount({
        accountName,
        firstName: "Legacy",
        lastName: "User",
        email,
        address: "12345 Snap One Dr",
        city: "Lehi",
        state: "UT",
        postalCode: "84404",
        phone: "801-111-1111",
        country: "US",
        companyName: ""
    }));
}

export async function markAccountAsConnect({ accountName }: { accountName: string; }): Promise<unknown[]> {
    return security16.withPool(() => repository.markAccountAsConnect({ accountName }));
}

export async function updateAccountType({ accountName, newType }: { accountName: string; newType: "Connect" | "Legacy" }): Promise<unknown[]> {
    return security16.withPool(() => repository.updateAccountType({ accountName, newType }));
}

function isValidAccountType(value: unknown): value is "Connect" | "Legacy" {
    return value === "Connect" || value === "Legacy";
}

function isValidConnectTier(value: unknown): value is ConnectTier | null {
    if (value === null) return true;
    return typeof value === "string" && (CONNECT_TIER_VALUES as string[]).includes(value);
}

function parseHandoffDate(value: unknown): Date | null {
    if (value === null) return null;
    if (typeof value !== "string" && !(value instanceof Date)) {
        throw new Error(`Invalid handoffDate '${String(value)}'. Must be an ISO date string or null.`);
    }
    const parsed = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(parsed.getTime())) {
        throw new Error(`Invalid handoffDate '${String(value)}'. Must be a valid date or null.`);
    }
    return parsed;
}

export async function patchAccount({ accountName, patch }: { accountName: string; patch: unknown }): Promise<{ updated: (keyof AccountPatch)[] }> {
    if (!patch || typeof patch !== "object") {
        throw new Error("Request body must be an object");
    }

    const sanitized: AccountPatch = {};
    const rawPatch = patch as Record<string, unknown>;

    if ("accountType" in rawPatch) {
        if (!isValidAccountType(rawPatch.accountType)) {
            throw new Error(`Invalid accountType '${String(rawPatch.accountType)}'. Must be 'Connect' or 'Legacy'.`);
        }
        sanitized.accountType = rawPatch.accountType;
    }

    if ("connectTier" in rawPatch) {
        if (!isValidConnectTier(rawPatch.connectTier)) {
            throw new Error(`Invalid connectTier '${String(rawPatch.connectTier)}'. Must be one of ${CONNECT_TIER_VALUES.join(", ")} or null.`);
        }
        sanitized.connectTier = rawPatch.connectTier;
    }

    if ("handoffDate" in rawPatch) {
        sanitized.handoffDate = parseHandoffDate(rawPatch.handoffDate);
    }

    if ("legacyConnectUpgrade" in rawPatch) {
        if (typeof rawPatch.legacyConnectUpgrade !== "boolean") {
            throw new Error(`Invalid legacyConnectUpgrade '${String(rawPatch.legacyConnectUpgrade)}'. Must be a boolean.`);
        }
        sanitized.legacyConnectUpgrade = rawPatch.legacyConnectUpgrade;
    }

    const updatedFields = Object.keys(sanitized) as (keyof AccountPatch)[];
    if (updatedFields.length === 0) {
        throw new Error("No updatable fields provided. Supported fields: accountType, connectTier, handoffDate, legacyConnectUpgrade.");
    }

    await security16.withPool(() => repository.patchAccount({ accountName, patch: sanitized }));

    return { updated: updatedFields };
}