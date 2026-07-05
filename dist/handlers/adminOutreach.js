import { db } from '../database/db.js';
import { getSession } from '../types.js';
import { config } from '../config.js';
export function registerAdminOutreach(bot) {
    bot.on('message', async (ctx, next) => {
        const adminId = ctx.from?.id.toString();
        if (!adminId || !config.ADMIN_IDS.includes(adminId) || !ctx.message || !('text' in ctx.message))
            return next();
        const session = getSession(adminId);
        const text = ctx.message.text.trim();
        if (text === '/cancel')
            return next();
        // 1. Broadcast Processing Block with Real-time metrics
        if (session.step === 'ADMIN_BROADCAST_TEXT') {
            const data = db.read();
            const userIds = Object.keys(data.users);
            session.step = 'IDLE';
            const trackingMsg = await ctx.reply(`⏳ *Initializing Global Mass Broadcast...*\nTarget scope: \`${userIds.length}\` users.`, { parse_mode: 'Markdown' });
            let successCount = 0;
            let failureCount = 0;
            let progressIndex = 0;
            for (const id of userIds) {
                try {
                    await bot.telegram.sendMessage(id, text);
                    successCount++;
                }
                catch (e) {
                    failureCount++;
                }
                progressIndex++;
                // Render live incremental feedback updates every 25 targets to stay beneath Telegram API rate-limits
                if (progressIndex % 25 === 0 || progressIndex === userIds.length) {
                    try {
                        await ctx.telegram.editMessageText(ctx.chat.id, trackingMsg.message_id, undefined, `⚡ *Broadcast Execution In Progress...*\n\n• Dispatched: \`${progressIndex} / ${userIds.length}\`\n• Success: \`${successCount}\` ✅\n• Bounces: \`${failureCount}\` ❌`, { parse_mode: 'Markdown' });
                    }
                    catch (_) { }
                }
                // Brief asynchronous sleep gap to avoid overloading system resources
                await new Promise((res) => setTimeout(res, 40));
            }
            db.log(adminId, 'BROADCAST_OUTREACH', `Dispatched broadcast payload size: ${text.length} chars. Delivered: ${successCount}, Failed: ${failureCount}`);
            return ctx.reply(`📢 *Broadcast Sequence Concluded!*\n• Total Targets Processed: \`${userIds.length}\`\n• Delivered Streams: \`${successCount}\` \n• Unreachable Bounces: \`${failureCount}\``, { parse_mode: 'Markdown' });
        }
        // 2. Individual DM - Step 1: Catch Target ID
        if (session.step === 'ADMIN_TARGET_USER_ID') {
            const data = db.read();
            if (!data.users[text]) {
                return ctx.reply('❌ This Telegram ID does not exist in our system database record. Try again:');
            }
            session.meta = { targetDmId: text };
            session.step = 'ADMIN_TARGET_USER_TEXT';
            return ctx.reply(`🎯 Target identified: @${data.users[text].username || 'User'}\n\nType the custom statement/ad message to push directly to this inbox:`);
        }
        // 3. Individual DM - Step 2: Dispatch Text
        if (session.step === 'ADMIN_TARGET_USER_TEXT') {
            const targetId = session.meta?.targetDmId;
            session.step = 'IDLE';
            // session.meta = null;
            try {
                await bot.telegram.sendMessage(targetId, text);
                db.log(adminId, 'DIRECT_DM_OUTREACH', `Sent direct DM message payload to user ${targetId}`);
                return ctx.reply(`✅ Message successfully delivered directly to chat ID \`${targetId}\`.`, { parse_mode: 'Markdown' });
            }
            catch (err) {
                return ctx.reply(`❌ Failed to drop text package inside inbox \`${targetId}\`. User might have stopped or blocked the interface ecosystem.`);
            }
        }
        return next();
    });
}
