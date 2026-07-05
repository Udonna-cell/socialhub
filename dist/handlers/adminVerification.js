import { Markup } from 'telegraf';
import { db } from '../database/db.js';
import { config } from '../config.js';
import { userMenu } from './user.js';
export function registerAdminVerification(bot) {
    bot.on('callback_query', async (ctx, next) => {
        const adminId = ctx.from?.id.toString();
        if (!adminId || !config.ADMIN_IDS.includes(adminId))
            return next();
        const callbackData = ctx.callbackQuery.data;
        if (!callbackData || !callbackData.startsWith('verify_user:'))
            return next();
        const [, action, targetUserId] = callbackData.split(':');
        const data = db.read();
        if (!data.users[targetUserId])
            return ctx.answerCbQuery('❌ Record missing.');
        const user = data.users[targetUserId];
        if (action === 'approve') {
            // Core safety flag check to prevent duplicate approval triggers
            const wasAlreadyApproved = user.tiktokStatus === 'approved';
            user.tiktokStatus = 'approved';
            db.log(adminId, 'USER_APPROVE', `Approved verification for user ${targetUserId} (@${user.username})`);
            // CRITICAL UPDATE: Process referral payouts only upon verified approval state
            if (!wasAlreadyApproved && user.referredBy && data.users[user.referredBy]) {
                const referrerId = user.referredBy;
                data.users[referrerId].balance += config.RATES.REFERRAL;
                data.users[referrerId].referralCount += 1;
                try {
                    await bot.telegram.sendMessage(referrerId, `👥 *Referral Verified!*\n\n@${user.username || 'User'} has successfully completed their TikTok account validation review. \`+$${config.RATES.REFERRAL.toFixed(4)}\` has been added to your balance instantly!`, { parse_mode: 'Markdown' });
                }
                catch (e) {
                    console.error(`Failed to dispatch alert message payload to referrer ID ${referrerId}:`, e);
                }
            }
            db.write(data);
            try {
                await ctx.editMessageText(`✅ Profile for user \`${targetUserId}\` has been APPROVED.`, { parse_mode: 'Markdown' });
            }
            catch (e) {
                await ctx.reply(`✅ Profile for user \`${targetUserId}\` has been APPROVED.`);
            }
            await bot.telegram.sendMessage(targetUserId, '🎉 *Awesome! Your account validation passed successfully!*\n\nYour dashboard layout options have unlocked completely below. Choose an item from the console keyboard menus to begin:', { parse_mode: 'Markdown', ...userMenu });
        }
        else {
            const oldHandle = user.tiktokUsername;
            user.tiktokStatus = 'unregistered';
            user.tiktokUsername = '';
            user.verificationToken = '';
            db.write(data);
            db.log(adminId, 'USER_REJECT', `Rejected verification for user ${targetUserId} (Had handle: ${oldHandle})`);
            try {
                await ctx.editMessageText(`❌ Profile for user \`${targetUserId}\` has been REJECTED.`, { parse_mode: 'Markdown' });
            }
            catch (e) {
                await ctx.reply(`❌ Profile for user \`${targetUserId}\` has been REJECTED.`);
            }
            await bot.telegram.sendMessage(targetUserId, '⚠️ Your verification checks failed. Could not trace the token phrase inside your bio. Run /start to resubmit.', Markup.removeKeyboard());
        }
        await ctx.answerCbQuery();
    });
}
