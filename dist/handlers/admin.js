import { Markup } from 'telegraf';
import { config } from '../config.js';
import { db } from '../database/db.js';
import { getSession } from '../types.js';
export const adminMenu = Markup.keyboard([
    ['➕ Add New Task', '✅ Verify'],
    ['👥 Manage Users', '💰 Pending Payouts'],
    ['📢 Outreach System', '📊 Total Metrics'],
    ['➕ Add Accounts', '➕ Add Email'],
    ['Create Accounts']
]).resize();
export function registerAdminHandlers(bot) {
    bot.hears('📊 Total Metrics', async (ctx) => {
        const userId = ctx.from?.id.toString();
        if (!userId || !config.ADMIN_IDS.includes(userId))
            return;
        const data = db.read();
        const totalUsers = Object.keys(data.users).length;
        const activeTasks = data.tasks.filter((t) => t.active).length;
        const totalWithdrawn = data.withdrawals
            .filter((w) => w.status === 'success')
            .reduce((sum, w) => sum + w.amount, 0);
        const logCount = data.auditLogs?.length || 0;
        await ctx.reply(`📊 *SocialHub Administration Control Metric Engine*\n\n• Enrolled Workers: \`${totalUsers}\` accounts\n• Active Working Tasks: \`${activeTasks}\` live loops\n• Dispatched Payout Reserves: \`$${totalWithdrawn.toFixed(4)}\` \n• System Audit Events: \`${logCount}\` actions logged`, { parse_mode: 'Markdown' });
    });
    bot.hears('👥 Manage Users', async (ctx) => {
        const userId = ctx.from?.id.toString();
        if (!userId || !config.ADMIN_IDS.includes(userId))
            return;
        await ctx.reply('📂 *User Ledger Management System*\n\nSelect a tool or profile segment ledger below:', {
            parse_mode: 'Markdown',
            ...Markup.inlineKeyboard([
                [{ text: '🔍 Search Global Profile Registry', callback_data: 'admin_user_ops:search' }],
                [{ text: '❌ View Unverified / Pending Users', callback_data: 'admin_view_users:unverified' }],
                [{ text: '✅ View Approved / Active Users', callback_data: 'admin_view_users:verified' }]
            ])
        });
    });
    bot.hears('📢 Outreach System', async (ctx) => {
        const userId = ctx.from?.id.toString();
        if (!userId || !config.ADMIN_IDS.includes(userId))
            return;
        await ctx.reply('📢 *Outreach & Promotional Dispatch Engine*\n\nChoose an advertising dispatch scope format:', {
            parse_mode: 'Markdown',
            ...Markup.inlineKeyboard([
                [{ text: '🌐 Broadcast Announcement (All Users)', callback_data: 'admin_msg:broadcast' }],
                [{ text: '👤 DM Individual User (Targeted ID)', callback_data: 'admin_msg:individual' }]
            ])
        });
    });
    bot.on('callback_query', async (ctx, next) => {
        const adminId = ctx.from?.id.toString();
        if (!adminId || !config.ADMIN_IDS.includes(adminId))
            return next();
        const cbData = ctx.callbackQuery.data;
        if (!cbData)
            return next();
        if (cbData === 'admin_user_ops:search') {
            const session = getSession(adminId);
            session.step = 'ADMIN_USER_SEARCH_QUERY';
            await ctx.reply('🔍 *Registry Deep Search Engine*\n\nPlease type the target Telegram ID or precise Username (without @) to retrieve metadata details:', { parse_mode: 'Markdown' });
            return ctx.answerCbQuery();
        }
        if (cbData.startsWith('admin_view_users:')) {
            const type = cbData.split(':')[1];
            const data = db.read();
            const allUsers = Object.values(data.users);
            let filtered = type === 'verified'
                ? allUsers.filter((u) => u.tiktokStatus === 'approved')
                : allUsers.filter((u) => u.tiktokStatus !== 'approved');
            if (filtered.length === 0) {
                return ctx.answerCbQuery('📂 No user accounts match this pool segment.');
            }
            await ctx.reply(`📋 *Listing ${type.toUpperCase()} accounts (${filtered.length}):*`, { parse_mode: 'Markdown' });
            for (const u of filtered) {
                const inlineButtons = [];
                if (u.tiktokStatus !== 'approved' && u.tiktokUsername) {
                    inlineButtons.push([{ text: '🌐 Inspect via Urlebird', url: `https://urlebird.com/user/${u.tiktokUsername}/` }], [{ text: 'Quick Approve ✅', callback_data: `verify_user:approve:${u.telegramId}` }], [{ text: 'Reject ❌', callback_data: `verify_user:reject:${u.telegramId}` }]);
                }
                await ctx.reply(`👤 *User Account card:*\n• ID: \`${u.telegramId}\`\n• Telegram: @${u.username}\n• TikTok Handle: \`${u.tiktokUsername || 'None'}\`\n• Status: *${u.tiktokStatus.toUpperCase()}*\n• Balance: \`$${u.balance.toFixed(4)}\``, {
                    parse_mode: 'Markdown',
                    reply_markup: inlineButtons.length > 0 ? { inline_keyboard: inlineButtons } : undefined
                });
            }
            return ctx.answerCbQuery();
        }
        if (cbData.startsWith('admin_msg:')) {
            const targetMode = cbData.split(':')[1];
            const session = getSession(adminId);
            if (targetMode === 'broadcast') {
                session.step = 'ADMIN_BROADCAST_TEXT';
                await ctx.reply('🌐 *Broadcast Mode Initiated.*\n\nEnter the promo/ad statement text message to push out everywhere:\n*(Type /cancel to abort)*', { parse_mode: 'Markdown' });
            }
            else if (targetMode === 'individual') {
                session.step = 'ADMIN_TARGET_USER_ID';
                await ctx.reply('👤 *Individual DM Mode Initiated.*\n\nPlease paste or type the exact Target User Telegram ID:', { parse_mode: 'Markdown' });
            }
            return ctx.answerCbQuery();
        }
        return next();
    });
    // Handle Search Input Form
    bot.on('message', async (ctx, next) => {
        const adminId = ctx.from?.id.toString();
        if (!adminId || !config.ADMIN_IDS.includes(adminId) || !ctx.message || !('text' in ctx.message))
            return next();
        const session = getSession(adminId);
        if (session.step !== 'ADMIN_USER_SEARCH_QUERY')
            return next();
        const text = ctx.message.text.trim();
        if (text.startsWith('/'))
            return next();
        const data = db.read();
        let foundUser = data.users[text]; // Direct ID match
        if (!foundUser) {
            foundUser = Object.values(data.users).find((u) => u.username.toLowerCase() === text.toLowerCase());
        }
        session.step = 'IDLE';
        if (!foundUser) {
            return ctx.reply(`❌ No user account registry match for query parameter \`${text}\`.`, { parse_mode: 'Markdown' });
        }
        const inlineOpts = [];
        if (foundUser.tiktokStatus !== 'approved') {
            inlineOpts.push([{ text: 'Force Validate Status ✅', callback_data: `verify_user:approve:${foundUser.telegramId}` }]);
        }
        return ctx.reply(`🎯 *Global Profile Located:*\n\n• User Database Key: \`${foundUser.telegramId}\`\n• Username Handle: @${foundUser.username}\n• Registered TikTok: \`${foundUser.tiktokUsername || 'None'}\`\n• Application Verification: *${foundUser.tiktokStatus.toUpperCase()}*\n• Ledger Ledger Balance: \`$${foundUser.balance.toFixed(4)}\`\n• Configured Wallet: \`${foundUser.walletAddress || 'Unset'}\`\n• Tracked Referrals: \`${foundUser.referralCount}\` users`, {
            parse_mode: 'Markdown',
            reply_markup: inlineOpts.length > 0 ? { inline_keyboard: inlineOpts } : undefined
        });
    });
}
