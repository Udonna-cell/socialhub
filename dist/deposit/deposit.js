import { Markup } from 'telegraf';
import { message } from 'telegraf/filters';
import axios from 'axios';
import * as crypto from 'crypto'; // Fixed: Correct namespace import for native Node crypto module
import { config } from '../config.js';
import { getSession } from '../types.js';
import { db } from '../database/db.js';
// A thread-safe transactional map indexed by Unique Transaction IDs (txId)
const activeTransactions = new Map();
// Quick-lookup reference mapping a userId to their current active txId
const userActiveTxMap = new Map();
const checkoutPaymentMenu = Markup.keyboard([
    ['🏛️ Bank Transfer (NGN)'],
    ['🪙 Cryptocurrency', '💼 Wallet Balance'],
    ['❌ Cancel Order']
]).resize();
const cryptoAssetMenu = Markup.keyboard([
    ['🟢 USDT (TRC-20)', '🔴 TRX (TRON network)'],
    ['🔵 LTC (Litecoin network)'],
    ['❌ Cancel Order']
]).resize();
const CRYPTO_COINGECKO_IDS = {
    '🟢 USDT (TRC-20)': 'tether',
    '🔴 TRX (TRON network)': 'tron',
    '🔵 LTC (Litecoin network)': 'litecoin'
};
async function getUsdNgnRate() {
    try {
        const res = await axios.get('https://open.er-api.com/v6/latest/USD');
        return res.data?.rates?.NGN || 1600;
    }
    catch (error) {
        console.error('Error fetching fiat exchange rate:', error);
        return 1600;
    }
}
async function getCryptoPriceInUsd(coinId) {
    try {
        const res = await axios.get(`https://api.coingecko.com/api/v3/simple/price?ids=${coinId}&vs_currencies=usd`);
        return res.data?.[coinId]?.usd || 1;
    }
    catch (error) {
        console.error('Error fetching crypto price:', error);
        if (coinId === 'tether')
            return 1.00;
        if (coinId === 'tron')
            return 0.16;
        if (coinId === 'litecoin')
            return 75.00;
        return 1;
    }
}
export function Deposit(bot) {
    // 1. Initial trigger
    bot.hears('🏦 Deposit', async (ctx) => {
        const userId = ctx.from?.id.toString();
        if (!userId)
            return;
        const session = getSession(userId);
        session.step = 'AWAITING_DEPOSIT_AMOUNT';
        await ctx.reply('✨ *Deposit Portal*\n\nPlease select or type the amount you want to deposit in USD:', {
            parse_mode: 'Markdown',
            ...Markup.keyboard([
                ["$5", '$10', '$20', '$50', '$100'],
                ['$250', '$500', '$1000'],
                ['❌ Cancel Order']
            ]).resize()
        });
    });
    // 2. Text input handler logic
    bot.on(message('text'), async (ctx) => {
        const userId = ctx.from?.id.toString();
        if (!userId)
            return;
        const session = getSession(userId);
        const text = ctx.message.text;
        if (text === '❌ Cancel Order') {
            // Clear out any structural mappings if they had a current active transaction
            const ongoingTxId = userActiveTxMap.get(userId);
            if (ongoingTxId) {
                activeTransactions.delete(ongoingTxId);
                userActiveTxMap.delete(userId);
            }
            session.step = 'IDLE';
            return ctx.reply('🤝 Deposit process cancelled.', Markup.removeKeyboard());
        }
        // --- CONFLICT-FREE ADMIN INVOICE DISPATCHER ---
        // Instead of parsing target user IDs, we target the specific unique transaction ID the admin is locked into
        if (config.ADMIN_IDS.includes(userId) && session.step?.startsWith('ADMIN_REPLYING_FOR_TX_')) {
            const activeTxId = session.step.replace('ADMIN_REPLYING_FOR_TX_', '');
            const txData = activeTransactions.get(activeTxId);
            if (!txData || txData.status !== 'PENDING_ADMIN_DETAILS') {
                session.step = 'IDLE';
                return ctx.reply('❌ This specific transaction has expired, been modified, or assigned to another administrator.');
            }
            const cleanAmountStr = txData.amount.replace('$', '');
            const numericAmount = parseFloat(cleanAmountStr) || 0;
            // Processing Bank Transfer Inputs
            if (txData.method.includes('Bank Transfer')) {
                const parts = text.split(':').map(p => p.trim());
                if (parts.length < 3) {
                    return ctx.reply('⚠️ Format error. Please strictly reply as:\n`Bank Name: Account Number: Account Name`');
                }
                const [bankName, accNumber, accName] = parts;
                const rate = await getUsdNgnRate();
                const ngnAmount = (numericAmount * rate).toLocaleString('en-US', { minimumFractionDigits: 2 });
                try {
                    txData.status = 'AWAITING_USER_PAYMENT'; // Atomically update state status
                    await bot.telegram.sendMessage(txData.userId, `💳 *Payment Invoice Issued*\n\n` +
                        `Your deposit request has been approved. Tap any value inside the blocks below to quickly copy it:\n\n` +
                        `💵 *Amount USD:* \`${txData.amount}\`\n` +
                        `📊 *Exchange Rate:* \`$1 = ₦${rate.toFixed(2)}\`\n` +
                        `🇳🇬 *Total Payable (NGN):* \`₦${ngnAmount}\`\n\n` +
                        `🏛️ *Bank Account Credentials:*\n` +
                        `• Bank Name: \`${bankName}\`\n` +
                        `• Account Number: \`${accNumber}\`\n` +
                        `• Account Name: \`${accName}\`\n\n` +
                        `⚠️ _Please complete the transfer and click the verification button below._`, {
                        parse_mode: 'Markdown',
                        ...Markup.inlineKeyboard([
                            [Markup.button.callback('✅ I Have Made Payment', `user_paid:${txData.txId}`)]
                        ])
                    });
                    session.step = 'IDLE';
                    return ctx.reply(`🚀 Billing invoices dispatched to user successfully for Tx: \`${txData.txId}\``);
                }
                catch (err) {
                    activeTransactions.delete(activeTxId);
                    userActiveTxMap.delete(txData.userId);
                    return ctx.reply('❌ Transmission failed. User session aborted.');
                }
            }
            // Processing Crypto Inputs
            if (txData.method.includes('Cryptocurrency')) {
                const cryptoLabel = txData.cryptoDetails || '';
                const geckoId = CRYPTO_COINGECKO_IDS[cryptoLabel] || 'tether';
                const coinPriceInUsd = await getCryptoPriceInUsd(geckoId);
                const exactUnits = (numericAmount / coinPriceInUsd).toFixed(6);
                try {
                    txData.status = 'AWAITING_USER_PAYMENT';
                    await bot.telegram.sendMessage(txData.userId, `🪙 *Crypto Invoice Issued*\n\n` +
                        `Your request to deposit has been approved. Please transfer the specific quantities detailed below:\n\n` +
                        `💵 *Target Value:* \`${txData.amount}\`\n` +
                        `💎 *Asset & Network:* \`${cryptoLabel}\`\n` +
                        `🔢 *Required Quantity:* \`${exactUnits} ${geckoId.toUpperCase()}\`\n\n` +
                        `📥 *Deposit Address (Tap to Copy):*\n` +
                        `\`${text}\`\n\n` +
                        `⚠️ _Ensure you send funds strictly via the specified network infrastructure._`, {
                        parse_mode: 'Markdown',
                        ...Markup.inlineKeyboard([
                            [Markup.button.callback('✅ I Have Made Payment', `user_paid:${txData.txId}`)]
                        ])
                    });
                    session.step = 'IDLE';
                    return ctx.reply(`🚀 Crypto address successfully delivered for Tx: \`${txData.txId}\``);
                }
                catch (err) {
                    activeTransactions.delete(activeTxId);
                    userActiveTxMap.delete(txData.userId);
                    return ctx.reply('❌ Transmission failed.');
                }
            }
        }
        // --- USER PIPELINE STATES ---
        if (session.step === 'AWAITING_DEPOSIT_AMOUNT') {
            let amount = text;
            if (!amount.startsWith('$'))
                amount = `$${amount}`;
            session.depositAmount = amount;
            session.step = 'AWAITING_DEPOSIT_METHOD';
            return ctx.reply(`💵 Amount Set: *${amount}*\n\nSelect your preferred payment architecture:`, { parse_mode: 'Markdown', ...checkoutPaymentMenu });
        }
        if (session.step === 'AWAITING_DEPOSIT_METHOD') {
            if (text === '🏛️ Bank Transfer (NGN)') {
                session.step = 'IDLE';
                const depositAmount = session.depositAmount || 'Unknown';
                // Generate a completely isolated unique Transaction ID
                const uniqueTxId = crypto.randomBytes(4).toString('hex');
                const fullName = `${ctx.from?.first_name || ''} ${ctx.from?.last_name || ''}`.trim();
                const username = ctx.from?.username ? `@${ctx.from.username}` : 'N/A';
                const txPayload = {
                    txId: uniqueTxId,
                    userId,
                    fullName,
                    username,
                    amount: String(depositAmount), // <-- Updated to cast string | number safely
                    method: text,
                    status: 'PENDING_ADMIN_DETAILS'
                };
                activeTransactions.set(uniqueTxId, txPayload);
                userActiveTxMap.set(userId, uniqueTxId);
                await ctx.reply(`⏳ *Request Logged*\n\nYour request for *${depositAmount}* via Bank Transfer is being queued. Billing details will arrive here shortly.`, { parse_mode: 'Markdown', ...Markup.removeKeyboard() });
                await alertAdminsOfNewTx(bot, txPayload);
                return;
            }
            if (text === '🪙 Cryptocurrency') {
                session.step = 'AWAITING_CRYPTO_ASSET';
                return ctx.reply('💎 *Asset Selection*\n\nPlease select one of our optimized low-fee coins/networks to continue:', { parse_mode: 'Markdown', ...cryptoAssetMenu });
            }
            if (text === '💼 Wallet Balance') {
                session.step = 'IDLE';
                return ctx.reply('🔄 Processing via internal Wallet Balance modules...');
            }
            return ctx.reply('❌ Selection invalid. Please use the interface buttons.');
        }
        if (session.step === 'AWAITING_CRYPTO_ASSET') {
            const allowedCoins = ['🟢 USDT (TRC-20)', '🔴 TRX (TRON network)', '🔵 LTC (Litecoin network)'];
            if (!allowedCoins.includes(text)) {
                return ctx.reply('❌ Please choose an available low-fee coin from the menu options.');
            }
            const depositAmount = session.depositAmount || 'Unknown';
            session.step = 'IDLE';
            const uniqueTxId = crypto.randomBytes(4).toString('hex');
            const fullName = `${ctx.from?.first_name || ''} ${ctx.from?.last_name || ''}`.trim();
            const username = ctx.from?.username ? `@${ctx.from.username}` : 'N/A';
            const txPayload = {
                txId: uniqueTxId,
                userId,
                fullName,
                username,
                amount: String(depositAmount), // <-- Updated to cast string | number safely
                method: 'Cryptocurrency',
                cryptoDetails: text,
                status: 'PENDING_ADMIN_DETAILS'
            };
            activeTransactions.set(uniqueTxId, txPayload);
            userActiveTxMap.set(userId, uniqueTxId);
            await ctx.reply(`⏳ *Crypto Order Generated*\n\nYour request for *${depositAmount}* via *${text}* has been routed to our operator desk. Address details will display directly here.`, { parse_mode: 'Markdown', ...Markup.removeKeyboard() });
            await alertAdminsOfNewTx(bot, txPayload);
        }
    });
    // 3. Callback Action: Admin clicks "✍️ Provide Details"
    bot.action(/^action_deposit:(.+)$/, async (ctx) => {
        const adminId = ctx.from?.id.toString();
        if (!adminId || !config.ADMIN_IDS.includes(adminId)) {
            return ctx.answerCbQuery('❌ Unauthorized action.');
        }
        const targetTxId = ctx.match[1];
        const txData = activeTransactions.get(targetTxId);
        if (!txData || txData.status !== 'PENDING_ADMIN_DETAILS') {
            return ctx.answerCbQuery('❌ Request already claimed, expired, or completed.');
        }
        const adminSession = getSession(adminId);
        // Lock the admin down to the exact Transaction ID instead of a static user ID
        adminSession.step = `ADMIN_REPLYING_FOR_TX_${targetTxId}`;
        await ctx.answerCbQuery();
        if (txData.method === 'Cryptocurrency') {
            await ctx.reply(`✍️ *Crypto Processing Dashboard*\n\`TX ID: ${targetTxId}\`\n\nPlease reply by pasting the specific wallet address for **${txData.cryptoDetails}**.`);
        }
        else {
            await ctx.reply(`✍️ *Bank Transfer Dashboard*\n\`TX ID: ${targetTxId}\`\n\nPlease provide payment information strictly in this format:\n\n\`Bank Name: Account Number: Account Name\``);
        }
    });
    // 4. Callback Action: User clicks "✅ I Have Made Payment"
    bot.action(/^user_paid:(.+)$/, async (ctx) => {
        const userId = ctx.from?.id.toString();
        const targetTxId = ctx.match[1];
        const txData = activeTransactions.get(targetTxId);
        if (!txData || txData.userId !== userId) {
            return ctx.answerCbQuery('❌ Reference session mismatch or old order.');
        }
        if (txData.status !== 'AWAITING_USER_PAYMENT') {
            return ctx.answerCbQuery('⚠️ Already verified or processing.');
        }
        txData.status = 'VERIFYING_PAYMENT';
        await ctx.answerCbQuery('Receipt notified!');
        await ctx.editMessageReplyMarkup(undefined); // Remove the payment button immediately
        await ctx.reply('⏳ *Payment Declared!* Administrators have been paged to verify your transaction assets.');
        // Direct the verification pipeline request to all admins mapped securely with the Unique Tx ID
        for (const adminId of config.ADMIN_IDS) {
            try {
                await bot.telegram.sendMessage(adminId, `🚨 *Payment Verification Alert!*\n` +
                    `━━━━━━━━━━━━━━━━━━━━\n` +
                    `🆔 *TX Reference ID:* \`${txData.txId}\`\n` +
                    `👤 *User:* ${txData.fullName} (\`${txData.userId}\`)\n` +
                    `💰 *Value:* ${txData.amount}\n` +
                    `💳 *Channel:* ${txData.method} ${txData.cryptoDetails ? `(${txData.cryptoDetails})` : ''}\n` +
                    `━━━━━━━━━━━━━━━━━━━━\n` +
                    `Click below to release credits to the customer context if verified.`, {
                    parse_mode: 'Markdown',
                    ...Markup.inlineKeyboard([
                        [Markup.button.callback('✅ Verify & Approve Payment', `admin_confirm:${txData.txId}`)]
                    ])
                });
            }
            catch (err) {
                console.error(err);
            }
        }
    });
    // 5. Callback Action: Admin clicks "✅ Verify & Approve Payment"
    bot.action(/^admin_confirm:(.+)$/, async (ctx) => {
        const adminId = ctx.from?.id.toString();
        if (!adminId || !config.ADMIN_IDS.includes(adminId)) {
            return ctx.answerCbQuery('❌ Access Denied.');
        }
        const targetTxId = ctx.match[1];
        const txData = activeTransactions.get(targetTxId);
        if (!txData || txData.status !== 'VERIFYING_PAYMENT') {
            return ctx.answerCbQuery('❌ This transaction hash has already been processed or deleted.');
        }
        txData.status = 'COMPLETED';
        await ctx.answerCbQuery('Transaction Closed.');
        await ctx.editMessageReplyMarkup(undefined); // Clean up the inline button metrics
        // Flush mappings completely from RAM stacks
        activeTransactions.delete(targetTxId);
        userActiveTxMap.delete(txData.userId);
        await ctx.reply(`🎉 *Transaction Complete:* TX \`${targetTxId}\` for user \`${txData.userId}\` has been successfully verified.`);
        // Warm user success execution notification
        try {
            await bot.telegram.sendMessage(txData.userId, `🎉 *Deposit Confirmed Successfully!*\n\n` +
                `Dear Valued Customer, your payment reference \`${targetTxId}\` has been validated and cleared by our management desk.\n\n` +
                `💼 *Deposited Balance:* \`${txData.amount}\` has been credited to your active wallet space.\n\n` +
                `✨ Thank you for choosing our automated ecosystem!`, { parse_mode: 'Markdown' });
            // Fixed: Stripped out the '$' sign from txData.amount before parsing to a Number
            const DB = db.read();
            const cleanAmount = txData.amount.replace('$', '');
            let newBalance = Number(DB.users[txData.userId].balance || 0) + Number(cleanAmount || 0);
            DB.users[txData.userId].balance = newBalance;
            db.write(DB);
        }
        catch (err) {
            console.error(`Failed to handle user balance payout update for ${txData.userId}:`, err);
        }
    });
}
// Utility administrative tracking notifier
async function alertAdminsOfNewTx(bot, tx) {
    const adminNoticeText = `📥 *Incoming Deposit Request*\n` +
        `━━━━━━━━━━━━━━━━━━━━\n` +
        `🆔 *TX ID:* \`${tx.txId}\`\n` +
        `👤 *Client:* ${tx.fullName} (${tx.username})\n` +
        `🆔 *User ID:* \`${tx.userId}\`\n` +
        `💰 *Value:* *${tx.amount}*\n` +
        `💳 *Gateway:* ${tx.method} ${tx.cryptoDetails ? `(${tx.cryptoDetails})` : ''}\n` +
        `━━━━━━━━━━━━━━━━━━━━\n` +
        `💡 _Click below to assign billing metadata details manually._`;
    for (const adminId of config.ADMIN_IDS) {
        try {
            await bot.telegram.sendMessage(adminId, adminNoticeText, {
                parse_mode: 'Markdown',
                ...Markup.inlineKeyboard([
                    [Markup.button.callback('✍️ Provide Details', `action_deposit:${tx.txId}`)]
                ])
            });
        }
        catch (error) {
            console.error(error);
        }
    }
}
