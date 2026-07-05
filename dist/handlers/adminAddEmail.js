import { accountsdb } from '../database/accounts.js';
import { getSession } from '../types.js';
import { config } from '../config.js';
import { image } from '../assets/image.js';
function isValidTikTokFormat(username) {
    const regex = /^[a-zA-Z0-9._]{2,24}$/;
    if (!regex.test(username))
        return false;
    if (username.endsWith('.'))
        return false;
    return true;
}
export function adminAddEmail(bot) {
    bot.hears('➕ Add Email', async (ctx) => {
        const userId = ctx.from?.id.toString();
        if (!userId || !config.ADMIN_IDS.includes(userId))
            return;
        const session = getSession(userId);
        session.step = 'ADMIN_Email_Adding';
        await ctx.replyWithPhoto({ source: image("adsBot.png") }, {
            caption: '📝 *Email Accounts adding*\n\nProvide your account bulk lists for validation checks:\n\n*Format:* Email:password:username (separated by space or lines)',
            parse_mode: 'Markdown',
        });
    });
    bot.on("message", async (ctx, next) => {
        const userId = ctx.from?.id.toString();
        if (!userId || !config.ADMIN_IDS.includes(userId) || !ctx.message || !('text' in ctx.message))
            return next();
        const session = getSession(userId);
        const text = ctx.message.text.trim();
        if (session.step !== 'ADMIN_Email_Adding')
            return next();
        const AccountsDB = accountsdb.read();
        // Updated pattern to match email:password:username separated by spaces or newlines
        // Matches: [anything except space/colon] : [anything except space/colon] : [anything except space/colon]
        const pattern = /[^\s:]+:[^\s:]+:[^\s:]+/g;
        const matches = text.match(pattern);
        if (!matches) {
            await ctx.reply("❌ No valid account format detected. Make sure you use the format:\n`Email:password:username`", { parse_mode: 'Markdown' });
            return;
        }
        // Map matches to the expected object shape { email, password, username }
        const accounts = matches.map(match => {
            const [email, password, username] = match.split(':');
            return { email, password, username };
        });
        await ctx.reply(`✅ Parsed ${accounts.length} accounts. Processing validation...`);
        const validAccounts = [];
        const skippedAccounts = [];
        // Filter based on the TikTok username validation rules
        accounts.forEach(acc => {
            if (acc.username && isValidTikTokFormat(acc.username)) {
                validAccounts.push({
                    email: acc.email,
                    password: acc.password,
                    username: acc.username,
                });
            }
            else {
                skippedAccounts.push(acc);
            }
        });
        try {
            // Ensure the array property exists in your DB object
            if (!AccountsDB.Invalied) {
                AccountsDB.Invalied = [];
            }
            // 1. Combine existing data with newly validated accounts
            const allAccounts = [...AccountsDB.Invalied, ...validAccounts];
            // 2. Filter out duplicate entries based on the username
            const seen = new Set();
            const uniqueAccounts = allAccounts.filter(item => {
                if (!item.username || seen.has(item.username)) {
                    return false;
                }
                seen.has(item.username);
                return true;
            });
            // 3. Save unique accounts back to the database
            AccountsDB.Emails = uniqueAccounts;
            accountsdb.write(AccountsDB);
            // Reset state
            session.step = 'IDLE';
            await ctx.reply(`💾 Database updated successfully!\n✨ Added: ${validAccounts.length} accounts\n⚠️ Skipped (Invalid format): ${skippedAccounts.length} accounts`);
        }
        catch (err) {
            ctx.reply("❌ Error: Could not save data to the database.");
            console.error(err);
        }
    });
}
