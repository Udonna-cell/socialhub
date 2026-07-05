import { Markup } from 'telegraf';
import { db } from '../database/db.js';
import { getSession } from '../types.js';
import { config } from '../config.js';
export function registerUserVerification(bot) {
    bot.on('message', async (ctx, next) => {
        const userId = ctx.from?.id.toString();
        if (!userId || !ctx.message || !('text' in ctx.message))
            return next();
        const session = getSession(userId);
        if (session.step !== 'AWAITING_TIKTOK_USERNAME')
            return next();
        const text = ctx.message.text.trim();
        if (text.startsWith('/'))
            return next();
        if (!text.startsWith('@')) {
            return ctx.reply('❌ Invalid format! Your username must start with @. Try again:');
        }
        const data = db.read();
        const isTaken = Object.values(data.users).some((u) => u.tiktokUsername.toLowerCase() === text.toLowerCase() && u.tiktokStatus === 'approved');
        if (isTaken) {
            return ctx.reply('❌ This TikTok handle is already verified under another active profile.');
        }
        const randomToken = Math.floor(100000 + Math.random() * 900000).toString();
        data.users[userId].tiktokUsername = text;
        data.users[userId].tiktokStatus = 'pending_verification';
        data.users[userId].verificationToken = randomToken;
        db.write(data);
        session.step = 'IDLE';
        await ctx.reply(`🔐 *Verify Account Ownership*\n\nTo prove you own the account \`${text}\`, update your public TikTok bio description to include this unique token code:\n\n👉 \`SH-${randomToken}\` 👈\n\n*(You can remove this code immediately after validation check finishes)*`, {
            parse_mode: 'Markdown',
            ...Markup.inlineKeyboard([
                { text: '🔄 Submit for Verification Check', callback_data: `user_confirm_bio:${userId}` }
            ])
        });
    });
    bot.on('callback_query', async (ctx, next) => {
        const callbackData = ctx.callbackQuery.data;
        if (!callbackData || !callbackData.startsWith('user_confirm_bio:'))
            return next();
        const [, userId] = callbackData.split(':');
        const data = db.read();
        const user = data.users[userId];
        if (!user)
            return ctx.answerCbQuery('❌ Account mapping not found.');
        user.tiktokStatus = 'pending';
        db.write(data);
        await ctx.editMessageText('⏳ *Verification request queued!*\n\nOur administrative management pipeline is scanning your profile bio description. Your layout panel will auto-unlock upon completion.', { parse_mode: 'Markdown' });
        await ctx.answerCbQuery('✅ Logged into review queue!');
        const formattedHandle = user.tiktokUsername.replace('@', '');
        const officialUrl = `https://www.tiktok.com/@${formattedHandle}`;
        const inspectorUrl = `https://urlebird.com/user/${formattedHandle}/`;
        for (const adminId of config.ADMIN_IDS) {
            await bot.telegram.sendMessage(adminId, `🔔 *New Bio-Token Review Request:*\n\n• User: @${ctx.from.username || 'None'}\n• Telegram ID: \`${userId}\`\n• TikTok: \`${user.tiktokUsername}\`\n• Expected Code: \`SH-${user.verificationToken}\``, {
                parse_mode: 'Markdown',
                reply_markup: {
                    inline_keyboard: [
                        [
                            { text: '🌐 Inspect via Urlebird', url: inspectorUrl },
                            { text: '🎬 Inspect via TikTok App', url: officialUrl }
                        ],
                        [
                            { text: 'Approve ✅', callback_data: `verify_user:approve:${userId}` },
                            { text: 'Reject ❌', callback_data: `verify_user:reject:${userId}` }
                        ]
                    ]
                }
            });
        }
    });
}
