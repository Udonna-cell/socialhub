import { db } from '../database/db.js';
import { getSession } from '../types.js';
import { config } from '../config.js';
export function registerAdminTasks(bot) {
    bot.hears('➕ Add New Task', async (ctx) => {
        const userId = ctx.from?.id.toString();
        if (!userId || !config.ADMIN_IDS.includes(userId))
            return;
        const session = getSession(userId);
        session.step = 'ADMIN_TASK_TYPE';
        await ctx.reply('🛠️ Enter task category requirement:\n(follow, like, comment, or view)');
    });
    bot.on('message', async (ctx, next) => {
        const userId = ctx.from?.id.toString();
        if (!userId || !config.ADMIN_IDS.includes(userId) || !ctx.message || !('text' in ctx.message))
            return next();
        const session = getSession(userId);
        const text = ctx.message.text.trim();
        if (text.startsWith('/'))
            return next();
        if (session.step === 'ADMIN_TASK_TYPE') {
            if (!['follow', 'like', 'comment', 'view'].includes(text.toLowerCase())) {
                return ctx.reply('❌ Invalid type. Please enter follow, like, comment, or view:');
            }
            session.meta = { type: text.toLowerCase() };
            session.step = 'ADMIN_TASK_LINK';
            return ctx.reply('🔗 Paste target TikTok URL link:');
        }
        if (session.step === 'ADMIN_TASK_LINK') {
            if (!text.toLowerCase().includes('tiktok.com')) {
                return ctx.reply('❌ Invalid. Link must be a valid TikTok address:');
            }
            session.meta.targetUrl = text;
            session.step = 'ADMIN_TASK_REWARD';
            const defaultRate = config.RATES[session.meta.type.toUpperCase()] || 0.001;
            return ctx.reply(`💰 Enter payout reward in USD (Default: \`${defaultRate}\`):`, { parse_mode: 'Markdown' });
        }
        if (session.step === 'ADMIN_TASK_REWARD') {
            const rewardVal = parseFloat(text);
            if (isNaN(rewardVal) || rewardVal <= 0)
                return ctx.reply('❌ Please enter a valid numerical threshold:');
            session.meta.reward = rewardVal;
            session.step = 'ADMIN_TASK_SLOTS';
            return ctx.reply('👥 Enter max slot interactions (User execution caps):');
        }
        if (session.step === 'ADMIN_TASK_SLOTS') {
            const slotsVal = parseInt(text);
            if (isNaN(slotsVal) || slotsVal <= 0)
                return ctx.reply('❌ Enter a valid whole integer:');
            const data = db.read();
            const newTaskId = `task_${Date.now()}`;
            data.tasks.push({
                id: newTaskId,
                type: session.meta.type,
                targetUrl: session.meta.targetUrl,
                reward: session.meta.reward,
                maxSlots: slotsVal,
                completedSlots: 0,
                active: true
            });
            db.write(data);
            db.log(userId, 'TASK_CREATE', `Created task ${newTaskId} [${session.meta.type}] for ${slotsVal} slots`);
            session.step = 'IDLE';
            session.meta = null;
            return ctx.reply('🚀 Done! Task successfully added and live.');
        }
        return next();
    });
    bot.on('callback_query', async (ctx, next) => {
        const adminId = ctx.from?.id.toString();
        if (!adminId || !config.ADMIN_IDS.includes(adminId))
            return next();
        const callbackData = ctx.callbackQuery.data;
        if (!callbackData || !callbackData.startsWith('verify_task:'))
            return next();
        const [, action, submissionId] = callbackData.split(':');
        const data = db.read();
        const subIndex = data.submissions.findIndex((s) => s.id === submissionId);
        if (subIndex === -1 || data.submissions[subIndex].status !== 'pending') {
            return ctx.answerCbQuery('⚠️ Already processed.');
        }
        const sub = data.submissions[subIndex];
        const task = data.tasks.find((t) => t.id === sub.taskId);
        if (action === 'approve') {
            sub.status = 'approved';
            if (task) {
                task.completedSlots += 1;
                data.users[sub.userId].balance += task.reward;
                if (task.completedSlots >= task.maxSlots)
                    task.active = false;
            }
            db.write(data);
            db.log(adminId, 'TASK_APPROVE', `Approved task submission ${submissionId} for user ${sub.userId}`);
            await ctx.editMessageCaption('✅ *Submission Approved!* Payout processed.', { parse_mode: 'Markdown' });
            await bot.telegram.sendMessage(sub.userId, `🎉 Your submission was approved! +$${task?.reward.toFixed(4)} has been credited.`);
        }
        else {
            sub.status = 'rejected';
            db.write(data);
            db.log(adminId, 'TASK_REJECT', `Rejected task submission ${submissionId} from user ${sub.userId}`);
            await ctx.editMessageCaption('❌ *Submission Rejected.*', { parse_mode: 'Markdown' });
            await bot.telegram.sendMessage(sub.userId, '❌ Your proof was rejected. Make sure your screenshot clearly shows you completed the task.');
        }
        await ctx.answerCbQuery();
    });
}
