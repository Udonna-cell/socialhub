import { db } from '../database/db.js';
import { getSession } from '../types.js';
import { config } from '../config.js';
export function registerUserTasks(bot) {
    // 1. EARN CRYPTO HANDLER
    bot.hears('💵 Earn Crypto', async (ctx) => {
        try {
            const userId = ctx.from?.id.toString();
            if (!userId)
                return;
            const data = db.read();
            const user = data.users[userId];
            if (!user || user.tiktokStatus !== 'approved')
                return;
            const availableTasks = data.tasks.filter((t) => t.active && t.completedSlots < t.maxSlots);
            const userSubmissions = data.submissions.filter((s) => s.userId === userId);
            const filtered = availableTasks.filter((t) => !userSubmissions.some((s) => s.taskId === t.id));
            if (filtered.length === 0) {
                return ctx.reply('🎉 You have cleared all available tasks for today! Check back later.');
            }
            const task = filtered[0];
            const session = getSession(userId);
            session.step = 'AWAITING_SCREENSHOT';
            session.meta.taskId = task.id;
            // FIXED: Switched to HTML parsing to prevent URL underscore crashes
            await ctx.reply(`🎯 <b>New Task Available!</b>\n\n` +
                `• <b>Action Required:</b> ${task.type.toUpperCase()}\n` +
                `• <b>Reward Payout:</b> $${task.reward.toFixed(4)}\n\n` +
                `👇 Complete the action here:\n${task.targetUrl}\n\n` +
                `⚠️ Take a screenshot after finishing and upload it here as proof. (Type /cancel to exit)`, { parse_mode: 'HTML' });
        }
        catch (error) {
            console.error('Error in Earn Crypto handler:', error);
        }
    });
    // 2. MESSAGE PROCESSING / SCREENSHOT SUBMISSION
    bot.on('message', async (ctx, next) => {
        try {
            const userId = ctx.from?.id.toString();
            if (!userId)
                return next();
            const session = getSession(userId);
            if (session.step !== 'AWAITING_SCREENSHOT' || !session.meta?.taskId)
                return next();
            // Handle cancel request and clean state
            if (ctx.message && 'text' in ctx.message && ctx.message.text === '/cancel') {
                session.step = 'IDLE';
                // session.meta = null;
                await ctx.reply('❌ Task submission canceled.');
                return;
            }
            if (!ctx.message || !('photo' in ctx.message)) {
                return ctx.reply('❌ Invalid format. Please upload an image screenshot as verification proof.');
            }
            const taskId = session.meta.taskId;
            const photoFileId = ctx.message.photo[ctx.message.photo.length - 1].file_id;
            const data = db.read();
            const submissionId = `sub_${Date.now()}`;
            data.submissions.push({
                id: submissionId,
                userId,
                taskId: taskId,
                proofUrl: photoFileId,
                status: 'pending',
                submittedAt: new Date().toISOString()
            });
            db.write(data);
            session.step = 'IDLE';
            // session.meta = null;
            await ctx.reply('📥 Screenshot received! It has been sent to admins for manual validation.');
            const userProfile = data.users[userId];
            const taskObj = data.tasks.find((t) => t.id === taskId);
            // Send to Admin channels/IDs
            for (const adminId of config.ADMIN_IDS) {
                try {
                    // FIXED: Switched to HTML parsing to prevent underscores in Usernames/IDs from crashing the code
                    await bot.telegram.sendPhoto(adminId, photoFileId, {
                        caption: `📝 <b>Task Submission Review</b>\n\n` +
                            `• User ID: <code>${userId}</code>\n` +
                            `• TikTok: <code>${userProfile?.tiktokUsername || 'Unknown'}</code>\n` +
                            `• Action: ${taskObj?.type?.toUpperCase() || 'UNKNOWN'}\n` +
                            `• Payout: $${taskObj?.reward ? taskObj.reward.toFixed(4) : '0.0000'}`,
                        parse_mode: 'HTML',
                        reply_markup: {
                            inline_keyboard: [[
                                    { text: 'Approve ✅', callback_data: `verify_task:approve:${submissionId}` },
                                    { text: 'Reject ❌', callback_data: `verify_task:reject:${submissionId}` }
                                ]]
                        }
                    });
                }
                catch (adminErr) {
                    console.error(`Failed to send submission to admin ${adminId}:`, adminErr);
                }
            }
        }
        catch (error) {
            console.error('Error processing message submission:', error);
            return next();
        }
    });
}
