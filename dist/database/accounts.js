import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';
let __filename = fileURLToPath(import.meta.url);
let __dirname = path.dirname(__filename);
let DB_PATH = path.join(__dirname, 'accounts.json');
if (!fs.existsSync(DB_PATH)) {
    fs.writeFileSync(DB_PATH, JSON.stringify({ users: {}, tasks: [], submissions: [], withdrawals: [], auditLogs: [] }, null, 2));
}
export const accountsdb = {
    read: () => JSON.parse(fs.readFileSync(DB_PATH, 'utf-8')),
    write: (data) => fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2)),
    log: (adminId, action, details) => {
        const data = JSON.parse(fs.readFileSync(DB_PATH, 'utf-8'));
        if (!data.auditLogs)
            data.auditLogs = [];
        data.auditLogs.push({
            timestamp: new Date().toISOString(),
            adminId,
            action,
            details
        });
        fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2));
    }
};
