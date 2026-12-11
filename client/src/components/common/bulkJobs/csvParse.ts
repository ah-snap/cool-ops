// Minimal RFC4180-ish CSV parser (handles quoted fields containing commas,
// quotes, and newlines) so we don't need to pull in a parsing dependency for
// what is otherwise "split on commas".

export function parseCsv(text: string): string[][] {
    const rows: string[][] = [];
    let row: string[] = [];
    let field = "";
    let inQuotes = false;
    let i = 0;
    const len = text.length;

    while (i < len) {
        const char = text[i];

        if (inQuotes) {
            if (char === '"') {
                if (text[i + 1] === '"') {
                    field += '"';
                    i += 2;
                    continue;
                }
                inQuotes = false;
                i++;
                continue;
            }
            field += char;
            i++;
            continue;
        }

        if (char === '"') {
            inQuotes = true;
            i++;
            continue;
        }
        if (char === ",") {
            row.push(field);
            field = "";
            i++;
            continue;
        }
        if (char === "\r") {
            i++;
            continue;
        }
        if (char === "\n") {
            row.push(field);
            rows.push(row);
            row = [];
            field = "";
            i++;
            continue;
        }
        field += char;
        i++;
    }

    if (field.length > 0 || row.length > 0) {
        row.push(field);
        rows.push(row);
    }

    return rows.filter((r) => !(r.length === 1 && r[0] === ""));
}

export interface ParsedCsv {
    headers: string[];
    rows: Record<string, string>[];
}

export function parseCsvToRecords(text: string): ParsedCsv {
    const table = parseCsv(text);
    if (table.length === 0) return { headers: [], rows: [] };

    const [headerRow, ...dataRows] = table;
    const headers = headerRow.map((h) => h.trim());
    const rows = dataRows.map((cells) => {
        const record: Record<string, string> = {};
        headers.forEach((header, idx) => {
            record[header] = (cells[idx] ?? "").trim();
        });
        return record;
    });

    return { headers, rows };
}
