import { db } from '../database/db.js';
import { config } from '../config.js';
export function registerAdminWithdrawals(bot) {
    bot.hears('💰 Pending Payouts', async (ctx) => {
        const userId = ctx.from?.id.toString();
        if (!userId || !config.ADMIN_IDS.includes(userId))
            return;
        const data = db.read();
        const pending = data.withdrawals.filter((w) => w.status === 'pending');
        if (pending.length === 0)
            return ctx.reply('✅ No pending withdrawals require processing.');
        for (const w of pending) {
            await ctx.reply(`📌 *Pending Transfer Request:*\n\n• Tx ID: \`${w.id}\`\n• User: \`${w.userId}\`\n• Amount: *$${w.amount.toFixed(4)}*\n• Address: \`${w.walletAddress}\``, {
                parse_mode: 'Markdown',
                reply_markup: {
                    inline_keyboard: [[
                            { text: 'Paid ✅', callback_data: `payout:approve:${w.id}` },
                            { text: 'Reject ❌', callback_data: `payout:reject:${w.id}` }
                        ]]
                }
            });
        }
    });
    bot.on('callback_query', async (ctx, next) => {
        const adminId = ctx.from?.id.toString();
        if (!adminId || !config.ADMIN_IDS.includes(adminId))
            return next();
        const callbackData = ctx.callbackQuery.data;
        if (!callbackData || !callbackData.startsWith('payout:'))
            return next();
        const [, action, withdrawalId] = callbackData.split(':');
        const data = db.read();
        const txIdx = data.withdrawals.findIndex((w) => w.id === withdrawalId);
        if (txIdx === -1 || data.withdrawals[txIdx].status !== 'pending') {
            return ctx.answerCbQuery('⚠️ Already processed.');
        }
        const tx = data.withdrawals[txIdx];
        if (action === 'approve') {
            data.withdrawals[txIdx].status = 'success';
            db.write(data);
            db.log(adminId, 'WITHDRAW_APPROVE', `Confirmed payout ${withdrawalId} of $${tx.amount} to user ${tx.userId}`);
            await ctx.editMessageText(`✅ Transaction \`${withdrawalId}\` marked as **PAID**.`, { parse_mode: 'Markdown' });
            await bot.telegram.sendMessage(tx.userId, `💸 Payout Sent! Your withdrawal of $${tx.amount.toFixed(4)} has been processed.`);
        }
        else {
            data.withdrawals[txIdx].status = 'rejected';
            data.users[tx.userId].balance += tx.amount;
            db.write(data);
            db.log(adminId, 'WITHDRAW_REJECT', `Rejected and refunded payout ${withdrawalId} for user ${tx.userId}`);
            await ctx.editMessageText(`❌ Transaction \`${withdrawalId}\` **REJECTED**. Funds refunded.`, { parse_mode: 'Markdown' });
            await bot.telegram.sendMessage(tx.userId, `⚠️ Your withdrawal request of $${tx.amount.toFixed(4)} was declined and refunded.`);
        }
        await ctx.answerCbQuery();
    });
}
