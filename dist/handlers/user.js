import { Markup } from 'telegraf';
import { db } from '../database/db.js';
export const userMenu = Markup.keyboard([
    ['💵 Earn Crypto', '📜 My History'],
    ['👤 Account Status', '👥 Invite Friends'],
    ['🏦 Wallet / Withdraw', '🏦 Deposit'],
    ['🛍️ Store']
]).resize();
export function registerUserHandlers(bot) {
    bot.use(async (ctx, next) => {
        const userId = ctx.from?.id.toString();
        if (!userId)
            return next();
        const targetButtons = ['💵 Earn Crypto', '🏦 Wallet / Withdraw', '📜 My History', '👥 Invite Friends'];
        if (ctx.message && 'text' in ctx.message && targetButtons.includes(ctx.message.text)) {
            const data = db.read();
            const user = data.users[userId];
            if (!user || user.tiktokStatus !== 'approved') {
                return ctx.reply('⚠️ Access Denied. Your account must be approved by an admin before you can use this feature.');
            }
        }
        return next();
    });
    bot.hears('👤 Account Status', async (ctx) => {
        const userId = ctx.from?.id.toString();
        if (!userId)
            return;
        const data = db.read();
        const user = data.users[userId];
        if (!user)
            return ctx.reply('⚠️ Profile missing. Run /start first.');
        await ctx.reply(`📋 *Account Details:*\n\n• TikTok: \`${user.tiktokUsername || 'Not linked'}\`\n• Status: *${(user.tiktokStatus || 'None').toUpperCase()}*\n• Invited Friends: \`${user.referralCount || 0}\` accounts\n• Current Balance: *$${(user.balance || 0).toFixed(4)}*`, { parse_mode: 'Markdown' });
    });
    bot.hears('👥 Invite Friends', async (ctx) => {
        const userId = ctx.from?.id.toString();
        if (!userId)
            return;
        const botInfo = await bot.telegram.getMe();
        const refLink = `https://t.me/${botInfo.username}?start=ref_${userId}`;
        const data = db.read();
        const user = data.users[userId];
        await ctx.reply(`👥 *Referral Program System*\n\nShare your link with friends to grow your balance. Balance credits are processed automatically when your referred friend completes profile verification!\n\n• *Reward per referral:* $0.0001\n• *Your successful invites:* \`${user?.referralCount || 0}\` users\n\n🔗 *Your Unique Invitation Link:*\n\`${refLink}\``, { parse_mode: 'Markdown' });
    });
}
