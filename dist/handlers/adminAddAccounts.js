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
export function adminAddAccounts(bot) {
    bot.hears('➕ Add Accounts', async (ctx) => {
        const userId = ctx.from?.id.toString();
        if (!userId || !config.ADMIN_IDS.includes(userId))
            return;
        const session = getSession(userId);
        session.step = 'ADMIN_Accounts_Adding';
        await ctx.replyWithPhoto({ source: image("adsBot.png") }, {
            caption: '📝 *TikTok Accounts adding*\n\nProvide your account bulk lists for validation checks:\n\n*Format:* username:password:email:password (separated by space or lines)',
            parse_mode: 'Markdown',
        });
    });
    bot.on("message", async (ctx, next) => {
        const userId = ctx.from?.id.toString();
        if (!userId || !config.ADMIN_IDS.includes(userId) || !ctx.message || !('text' in ctx.message))
            return next();
        const session = getSession(userId);
        const text = ctx.message.text.trim();
        if (session.step !== 'ADMIN_Accounts_Adding')
            return next();
        const AccountsDB = accountsdb.read();
        // Pattern to capture 4 items separated by 3 colons, ignoring outer whitespaces
        // Matches format: username:password:email:password
        const pattern = /[^\s:]+:[^\s:]+:[^\s:]+:[^\s:]+/g;
        const matches = text.match(pattern);
        if (!matches) {
            await ctx.reply("❌ No valid account format detected. Make sure you use the format:\n`username:password:email:password`", { parse_mode: 'Markdown' });
            return;
        }
        // Map matches into structured objects
        const accounts = matches.map(match => {
            const [username, password, email, password_2] = match.split(':');
            return { username, password, email, password_2, valid: false, type: "" };
        });
        await ctx.reply(`✅ Parsed ${accounts.length} potential accounts. Checking formats...`);
        const validAccounts = [];
        const skippedAccounts = [];
        // Filter based on the TikTok username validation rules
        accounts.forEach(acc => {
            if (acc.username && isValidTikTokFormat(acc.username)) {
                validAccounts.push(acc);
            }
            else {
                skippedAccounts.push(acc);
            }
        });
        try {
            if (!AccountsDB.TKTK) {
                AccountsDB.TKTK = [];
            }
            // 1. Combine existing items with newly validated entries
            const allAccounts = [...AccountsDB.TKTK, ...validAccounts];
            // 2. Enforce unique entries based on the TikTok username
            const seen = new Set();
            const uniqueAccounts = allAccounts.filter(item => {
                if (!item.username || seen.has(item.username)) {
                    return false;
                }
                seen.add(item.username);
                return true;
            });
            // 3. Save clean data structure back to database
            AccountsDB.TKTK = uniqueAccounts;
            accountsdb.write(AccountsDB);
            session.step = 'IDLE';
            await ctx.reply(`💾 Database updated successfully!\n✨ Added: ${validAccounts.length} accounts\n⚠️ Skipped (Invalid username format): ${skippedAccounts.length} accounts`);
        }
        catch (err) {
            ctx.reply("❌ Error: Could not update database structure.");
            console.error(err);
        }
    });
}
