import { Telegraf, Markup } from 'telegraf';
import { config } from './config.js';
import { db } from './database/db.js';
import { image } from './assets/image.js';
import { registerUserHandlers, userMenu } from './handlers/user.js';
import { registerAdminHandlers, adminMenu } from './handlers/admin.js';
import { registerUserVerification } from './handlers/userVerification.js';
import { registerAdminVerification } from './handlers/adminVerification.js';
import { registerUserTasks } from './handlers/userTasks.js';
import { registerAdminTasks } from './handlers/adminTasks.js';
import { registerUserWithdrawals } from './handlers/userWithdrawals.js';
import { registerAdminWithdrawals } from './handlers/adminWithdrawals.js';
import { registerAdminOutreach } from './handlers/adminOutreach.js';
import { adminAddAccounts } from './handlers/adminAddAccounts.js';
import { adminAddEmail } from './handlers/adminAddEmail.js';
import { adminVerify } from './handlers/adminVerify.js';
import { store } from './store/store.js';
import { getSession } from './types.js';
import { TikTok } from './store/tiktok.js';
import { createAccount } from './handlers/createAccount.js';
import { Deposit } from './deposit/deposit.js';
const bot = new Telegraf(config.BOT_TOKEN);
bot.command('cancel', async (ctx) => {
    const userId = ctx.from?.id.toString();
    if (!userId)
        return;
    const session = getSession(userId);
    session.step = 'IDLE';
    // session.meta = null;
    const data = db.read();
    const user = data.users[userId];
    if (config.ADMIN_IDS.includes(userId)) {
        await ctx.reply('🔄 Control deck operation aborted. System menus re-indexed.', adminMenu);
    }
    else if (user && user.tiktokStatus === 'approved') {
        await ctx.reply('🔄 Operation cancelled. Returned back to main operations deck.', userMenu);
    }
    else {
        await ctx.reply('🔄 Operation cancelled. Send /start to update onboarding.', Markup.removeKeyboard());
    }
});
bot.start(async (ctx) => {
    const userId = ctx.from?.id.toString();
    if (!userId)
        return;
    if (config.ADMIN_IDS.includes(userId)) {
        return ctx.replyWithPhoto({ source: image("onboardingAdmin.png") }, { caption: '👋 Welcome Boss! Running administrative control engine.', ...adminMenu });
    }
    const data = db.read();
    const isBrandNew = !data.users[userId];
    // register the user
    if (isBrandNew) {
        let referrerId = undefined;
        const startPayload = (ctx.message && 'text' in ctx.message) ? ctx.message.text.split(' ')[1] : '';
        if (startPayload && startPayload.startsWith('ref_')) {
            const parsedRef = startPayload.replace('ref_', '').trim();
            if (data.users[parsedRef] && parsedRef !== userId) {
                referrerId = parsedRef;
            }
        }
        // Initialize mapping metadata. Referral links are mapped here, but rewards are deferred until approval.
        data.users[userId] = {
            telegramId: userId,
            username: ctx.from.username || 'unknown',
            tiktokUsername: '',
            tiktokStatus: 'unregistered',
            verificationToken: '',
            balance: 0,
            wallet: {
                faucetpay: "",
                bybit: "",
                cwallet: ""
            },
            referralCount: 0,
            referredBy: referrerId
        };
        db.write(data);
    }
    const user = data.users[userId];
    if (user.tiktokStatus === 'unregistered') {
        const session = getSession(userId);
        session.step = 'AWAITING_TIKTOK_USERNAME';
        return (await ctx.replyWithPhoto({ source: image("onboarding.png") }, {
            caption: `👋 Welcome to ${config.NAME}!\n\nTo start earning crypto, please provide your exact TikTok username (e.g., @yourprofile) for verification:`,
            parse_mode: 'Markdown',
            ...Markup.removeKeyboard()
        }));
    }
    else if (user.tiktokStatus === 'pending_verification') {
        return ctx.reply(`🔐 Account ownership validation code is pending. Make sure your profile bio description contains: \`SH-${user.verificationToken}\``, { parse_mode: 'Markdown' });
    }
    else if (user.tiktokStatus === 'pending') {
        return ctx.reply('⏳ Your TikTok profile is currently under review by our admin team. Please hold tight!', Markup.removeKeyboard());
    }
    await ctx.reply("Update 🎊 3.45");
    await ctx.replyWithPhoto({ source: image("onboarding2.png") }, { caption: '🚀 Welcome to SocialHub! Choose an action below.', ...userMenu });
});
registerUserHandlers(bot);
registerAdminHandlers(bot);
registerUserVerification(bot);
registerAdminVerification(bot);
registerUserTasks(bot);
registerAdminTasks(bot);
registerUserWithdrawals(bot);
registerAdminWithdrawals(bot);
registerAdminOutreach(bot);
adminAddAccounts(bot);
adminAddEmail(bot);
adminVerify(bot);
store(bot);
TikTok(bot);
createAccount(bot);
Deposit(bot);
bot.catch((err, ctx) => {
    console.error(`💥 Error encountered for update ${ctx.update.update_id}:`, err);
});
bot.launch();
console.log("🤖 SocialHub Bot running flawlessly via Telegraf Pipeline...");
process.once('SIGINT', () => bot.stop('SIGINT'));
process.once('SIGTERM', () => bot.stop('SIGTERM'));
