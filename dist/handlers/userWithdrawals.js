import { db } from '../database/db.js';
import { getSession } from '../types.js';
import { config } from '../config.js';
export function registerUserWithdrawals(bot) {
    bot.hears('🏦 Wallet / Withdraw', async (ctx) => {
        const userId = ctx.from?.id.toString();
        if (!userId)
            return;
        const data = db.read();
        const user = data.users[userId];
        if (!user)
            return;
        await ctx.reply(`🏦 *Wallet Balance Dashboard*\n\n• *Available Balance:* $${user.balance.toFixed(4)}\n• *Minimum Withdrawal:* $${config.MIN_WITHDRAWAL.toFixed(3)}\n\n👉 Type /withdraw to initiate a cashout.`, { parse_mode: 'Markdown' });
    });
    bot.command('withdraw', async (ctx) => {
        const userId = ctx.from?.id.toString();
        if (!userId)
            return;
        const data = db.read();
        const user = data.users[userId];
        if (user.balance < config.MIN_WITHDRAWAL) {
            return ctx.reply(`❌ Insufficient funds. You need at least $${config.MIN_WITHDRAWAL.toFixed(3)} to request a withdrawal.`);
        }
        const session = getSession(userId);
        session.step = 'AWAITING_WITHDRAWAL_AMOUNT';
        await ctx.reply(`💰 Enter payout amount (Max: $${user.balance.toFixed(4)}):`);
    });
    bot.on('message', async (ctx, next) => {
        const userId = ctx.from?.id.toString();
        if (!userId || !ctx.message || !('text' in ctx.message))
            return next();
        const session = getSession(userId);
        const text = ctx.message.text.trim();
        if (text.startsWith('/'))
            return next();
        if (session.step === 'AWAITING_WITHDRAWAL_AMOUNT') {
            const amount = parseFloat(text);
            const data = db.read();
            const user = data.users[userId];
            if (isNaN(amount) || amount < config.MIN_WITHDRAWAL || amount > user.balance) {
                return ctx.reply(`❌ Invalid amount. Choose a value between $${config.MIN_WITHDRAWAL} and $${user.balance.toFixed(4)}:`);
            }
            session.meta = { withdrawalAmount: amount };
            session.step = 'AWAITING_WALLET_ADDRESS';
            return ctx.reply('💳 Enter your Crypto Wallet address (e.g., USDT TON or TRC20 destination):');
        }
        if (session.step === 'AWAITING_WALLET_ADDRESS') {
            if (text.length < 8)
                return ctx.reply('❌ Invalid address format. Please try again:');
            // FIXED: Added a safety fallback check to ensure meta and withdrawalAmount exist
            const targetAmount = session.meta?.withdrawalAmount;
            if (targetAmount === undefined) {
                session.step = 'IDLE';
                return ctx.reply('❌ Error: Withdrawal session data lost. Please start over with /withdraw.');
            }
            const data = db.read();
            const user = data.users[userId];
            user.balance -= targetAmount;
            user.walletAddress = text; // Persist last known working destination address
            const withdrawalId = `wdr_${Date.now()}`;
            data.withdrawals.push({
                id: withdrawalId,
                userId,
                amount: targetAmount,
                walletAddress: text,
                status: 'pending',
                timestamp: new Date().toISOString()
            });
            db.write(data);
            session.step = 'IDLE';
            // session.meta = null;
            await ctx.reply(`✅ Request logged! \n\nAmount: $${targetAmount.toFixed(4)}\nAddress: \`${text}\`\nStatus: Pending Admin Dispatch.`, { parse_mode: 'Markdown' });
            for (const adminId of config.ADMIN_IDS) {
                await bot.telegram.sendMessage(adminId, `💰 *New Withdrawal Pending Transfer*\n\n• User ID: \`${userId}\`\n• Amount: $${targetAmount.toFixed(4)}\n• Address: \`${text}\``, {
                    parse_mode: 'Markdown',
                    reply_markup: {
                        inline_keyboard: [[
                                { text: 'Mark Paid ✅', callback_data: `payout:approve:${withdrawalId}` },
                                { text: 'Reject / Refund ❌', callback_data: `payout:reject:${withdrawalId}` }
                            ]]
                    }
                });
            }
            return;
        }
        return next();
    });
    bot.hears('📜 My History', async (ctx) => {
        const userId = ctx.from?.id.toString();
        if (!userId)
            return;
        const data = db.read();
        const history = data.withdrawals.filter((w) => w.userId === userId);
        if (history.length === 0)
            return ctx.reply('📜 No withdrawal transaction history found.');
        let report = `📜 *Your Payout History Ledger:*\n\n`;
        history.forEach((w, idx) => {
            report += `${idx + 1}. *$${w.amount.toFixed(4)}* ➡️ \`${w.status.toUpperCase()}\`\n📅 _${w.timestamp.split('T')[0]}_\n\n`;
        });
        await ctx.reply(report, { parse_mode: 'Markdown' });
    });
}
