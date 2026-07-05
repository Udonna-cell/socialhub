import { Markup } from 'telegraf';
import { config } from '../config.js';
// import { db } from '../database/db.js';
import { accountsdb } from '../database/accounts.js';
import { getSession } from '../types.js';
import { generateRomanName, generateSecurePassword } from '../utility/createAccount.js';
import { bioDB } from '../database/bio.js';
// 📱 Added sleek emojis to the platform menu
export const accountMenu = Markup.keyboard([
    ['🎵 TikTok', '🎧 Spotify'],
    ['🎬 Netflix', '💬 Discord']
]).resize();
// 🛠️ Reusable helper function to generate and send credentials without repeating code
async function sendNewCredentials(ctx, session, DB) {
    if (!DB?.Emails || DB.Emails.length === 0) {
        await ctx.reply("❌ Error: No available email accounts found in the database.");
        return;
    }
    const randomIndex = Math.floor(Math.random() * DB.Emails.length);
    const randomEmail = DB.Emails[randomIndex];
    session.activeEmail = randomEmail;
    const accountDetail = {
        username: generateRomanName(),
        password: generateSecurePassword(),
        email: randomEmail.email,
        password_2: randomEmail.password,
        bio: bioDB.read().bios[randomIndex]
    };
    session.currentCreatingAccount = accountDetail;
    const message = `✨ *Account Credentials* ✨\n\n` +
        `👤 *Username:* \`${accountDetail.username}\`\n` +
        `🔑 *Password:* \`${accountDetail.password}\`\n` +
        `🌱*Bio:* \`${accountDetail.bio}\`\n` +
        `📧 *Email Address:* \`${accountDetail.email}\`\n` +
        `🔒 *Security Password:* \`${accountDetail.password_2}\``;
    await ctx.reply(message, {
        parse_mode: "Markdown",
        ...Markup.inlineKeyboard([
            [Markup.button.callback('❌ Wrong Email', 'wrong_email')],
            [Markup.button.callback('✅ Created Account', 'created')]
        ])
    });
}
export function createAccount(bot) {
    bot.hears('Create Accounts', async (ctx) => {
        await ctx.reply("🤖 Please select a platform from the menu below to initiate account creation:", accountMenu);
    });
    // Supporting both plain and emoji versions just in case
    bot.hears(['TikTok', '🎵 TikTok'], async (ctx) => {
        const userId = ctx.from?.id.toString();
        if (!userId || !config.ADMIN_IDS.includes(userId))
            return;
        const DB = accountsdb.read();
        const session = getSession(userId);
        session.step = 'Creating_Account';
        session.Index = 1;
        await ctx.reply("🚀 Account generation initiated. Please use the following generated credentials to complete registration:", Markup.removeKeyboard());
        await sendNewCredentials(ctx, session, DB);
    });
    bot.action('wrong_email', async (ctx) => {
        const userId = ctx.from?.id.toString();
        if (!userId || !config.ADMIN_IDS.includes(userId))
            return;
        const session = getSession(userId);
        const invalidEmail = session.activeEmail;
        // Safety check: Exit early if invalidEmail is undefined
        if (!invalidEmail) {
            return ctx.answerCbQuery("❌ Error: Active email session tracking data lost.");
        }
        const DB = accountsdb.read();
        await ctx.answerCbQuery("🔄 Getting a new Email, please wait...");
        if (!DB.Invalid_Emails)
            DB.Invalid_Emails = [];
        DB.Invalid_Emails.push(invalidEmail);
        // FIXED: Explicitly type the incoming parameter signature to avoid implicit any
        const index = DB.Emails.findIndex(({ email }) => email === invalidEmail.email);
        if (index !== -1) {
            DB.Emails.splice(index, 1);
        }
        accountsdb.write(DB);
        await sendNewCredentials(ctx, session, DB);
    });
    bot.action('created', async (ctx) => {
        const userId = ctx.from?.id.toString();
        if (!userId || !config.ADMIN_IDS.includes(userId))
            return;
        const session = getSession(userId);
        const usedEmail = session.activeEmail;
        // Safety check: Exit early if usedEmail is undefined
        if (!usedEmail) {
            return ctx.answerCbQuery("❌ Error: Active email session tracking data lost.");
        }
        const DB = accountsdb.read();
        await ctx.answerCbQuery("🎉 Well done! Proceeding to the next one...");
        // FIXED: Explicitly type the incoming parameter signature to avoid implicit any
        const index = DB.Emails.findIndex(({ email }) => email === usedEmail.email);
        if (index !== -1) {
            DB.Emails.splice(index, 1);
        }
        if (!DB.TKTK)
            DB.TKTK = [];
        DB.TKTK.push(session.currentCreatingAccount);
        accountsdb.write(DB);
        await sendNewCredentials(ctx, session, DB);
    });
}
