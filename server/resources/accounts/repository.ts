import sql from "mssql";
import * as queries from "./queries.js"
import type { AccountPatch, CreateLegacyAccountInput, CreateLegacyAccountResultRow, MarkAccountAsConnectInput, UpdateAccountTypeInput, UpdateConnectTierInput, UpdateHandoffDateInput, UpdateLegacyConnectUpgradeInput } from "./dtos.js";

export async function createLegacyAccount({ accountName, firstName, lastName, email, address, city, state, postalCode, phone, country, companyName }: CreateLegacyAccountInput): Promise<CreateLegacyAccountResultRow[]> {
    const query = queries.createLegacyAccount;

    const request = new sql.Request();
    request.input('accontName', sql.VarChar(25), accountName);
    request.input('firstName', sql.VarChar(50), firstName);
    request.input('lastName', sql.VarChar(50), lastName);
    request.input('email', sql.VarChar(100), email);
    request.input('address', sql.VarChar(255), address);
    request.input('city', sql.VarChar(100), city);
    request.input('state', sql.VarChar(50), state);
    request.input('postalCode', sql.VarChar(20), postalCode);
    request.input('phone', sql.VarChar(25), phone);
    request.input('country', sql.VarChar(50), country);
    request.input('companyName', sql.VarChar(255), companyName);

    // return { request, query, queries };
    const result = await request.query(query);
    console.log("Create Legacy Account Result", result);
    return result.recordset;
}

export async function markAccountAsConnect({ accountName }: MarkAccountAsConnectInput): Promise<unknown[]> {
    const query = queries.markAccountAsConnect;

    const request = new sql.Request();
    request.input('accontName', sql.VarChar(25), accountName);

    const result = await request.query(query);
    console.log("Mark Account As Connect Result", result);
    return result.recordset;
}

export async function updateAccountType({ accountName, newType }: UpdateAccountTypeInput): Promise<unknown[]> {
    const query = queries.updateAccountType;

    const request = new sql.Request();
    request.input('accontName', sql.VarChar(25), accountName);
    request.input('accountType', sql.VarChar(10), newType);

    const result = await request.query(query);
    console.log("Update Account Type Result", result);
    return result.recordset;
}

export async function updateConnectTier({ accountName, connectTier }: UpdateConnectTierInput): Promise<unknown[]> {
    const query = queries.updateConnectTier;

    const request = new sql.Request();
    request.input('accontName', sql.VarChar(25), accountName);
    request.input('connectTier', sql.VarChar(50), connectTier);

    const result = await request.query(query);
    console.log("Update Connect Tier Result", result);
    return result.recordset;
}

export async function updateHandoffDate({ accountName, handoffDate }: UpdateHandoffDateInput): Promise<unknown[]> {
    const query = queries.updateHandoffDate;

    const request = new sql.Request();
    request.input('accontName', sql.VarChar(25), accountName);
    request.input('handoffDate', sql.DateTime, handoffDate);

    const result = await request.query(query);
    console.log("Update Handoff Date Result", result);
    return result.recordset;
}

export async function updateLegacyConnectUpgrade({ accountName, legacyConnectUpgrade }: UpdateLegacyConnectUpgradeInput): Promise<unknown[]> {
    const query = queries.updateLegacyConnectUpgrade;

    const request = new sql.Request();
    request.input('accontName', sql.VarChar(25), accountName);
    request.input('legacyConnectUpgrade', sql.Bit, legacyConnectUpgrade);

    const result = await request.query(query);
    console.log("Update Legacy Connect Upgrade Result", result);
    return result.recordset;
}

export async function patchAccount({ accountName, patch }: { accountName: string; patch: AccountPatch }): Promise<void> {
    if (patch.accountType !== undefined) {
        await updateAccountType({ accountName, newType: patch.accountType });
    }
    if (patch.connectTier !== undefined) {
        await updateConnectTier({ accountName, connectTier: patch.connectTier });
    }
    if (patch.handoffDate !== undefined) {
        await updateHandoffDate({ accountName, handoffDate: patch.handoffDate });
    }
    if (patch.legacyConnectUpgrade !== undefined) {
        await updateLegacyConnectUpgrade({ accountName, legacyConnectUpgrade: patch.legacyConnectUpgrade });
    }
}
