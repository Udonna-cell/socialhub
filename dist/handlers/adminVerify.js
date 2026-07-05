import { Markup } from 'telegraf';
import { accountsdb } from '../database/accounts.js';
export let INDEX = 0;
export function adminVerify(bot) {
    bot.hears("✅ Verify", async (ctx) => {
        ctx.reply('Select a verification process to start with', Markup.inlineKeyboard([
            [
                Markup.button.callback("Accounts", "Accounts"),
                Markup.button.callback("Emails", "Emails")
            ],
            [
                Markup.button.callback("Users", "Users"),
                Markup.button.callback("Tasks", "Tasks")
            ],
            [
                Markup.button.callback("Withdraws", 'Withdraws'),
                Markup.button.callback("Deposits", 'Deposits')
            ],
        ]));
    });
    bot.action("Accounts", async (ctx) => {
        // Get all the list of unverified Accounts
        const Accounts = accountsdb.read();
        // if (INDEX > Accounts.Invalied.length)
        await ctx.reply(`⚠️ *${Accounts.TKTK.length}* Accounts are waiting for verification`, { parse_mode: 'Markdown' });
        await ctx.reply(`🔔 *TikTok Account*\n\n` +
            `*Username:* \`@${Accounts.TKTK[INDEX].username}\`\n` +
            `*Password:* \`${Accounts.TKTK[INDEX].password}\`\n` +
            `*Email:* \`${Accounts.TKTK[INDEX].email}\`\n` +
            `*Password 2:* \`${Accounts.TKTK[INDEX].password_2}\``, {
            parse_mode: "Markdown",
            ...Markup.inlineKeyboard([
                [
                    Markup.button.callback("✅ Verify", "Verify"),
                    Markup.button.callback("Skip", "Skip")
                ],
                [
                    Markup.button.url("🔍 Inspect", `https://www.tiktok.com/@${Accounts.TKTK[INDEX].username}`)
                ]
            ])
        });
        ctx.answerCbQuery();
    });
    bot.action("Emails", async (ctx) => {
        // Get all the list of unverified Accounts
        const Emails = (accountsdb.read()).Emails.filter(email => email.valid == false);
        // if (INDEX > Accounts.Invalied.length)
        await ctx.reply(`⚠️ *${Emails.length}* Emails are waiting for verification`, { parse_mode: 'Markdown' });
        if (Emails.length != 0 && INDEX > Emails.length) {
            await ctx.reply(`🔔 *TikTok Account*\n\n` +
                `*Username:* \`@${Emails[INDEX].username}\`\n` +
                `*Password:* \`${Emails[INDEX].password}\`\n` +
                `*Email:* \`${Emails[INDEX].email}\`\n`, {
                parse_mode: "Markdown",
                ...Markup.inlineKeyboard([
                    [
                        Markup.button.callback("✅ Verify", "Verify"),
                        Markup.button.callback("Skip", "Skip")
                    ]
                ])
            });
        }
        ctx.answerCbQuery();
    });
    bot.action("Tasks", async (ctx) => {
        // Get all the list of unverified Accounts
        const Accounts = accountsdb.read();
        // if (INDEX > Accounts.Invalied.length)
        await ctx.reply(`⚠️ *${Accounts.Invalied.length}* Accounts are waiting for verification`, { parse_mode: 'Markdown' });
        await ctx.reply(`🔔 *TikTok Account*\n\n` +
            `*Username:* \`@${Accounts.Invalied[INDEX].username}\`\n` +
            `*Password:* \`${Accounts.Invalied[INDEX].password}\`\n` +
            `*Email:* \`${Accounts.Invalied[INDEX].email}\`\n` +
            `*Password 2:* \`${Accounts.Invalied[INDEX].password_2}\``, {
            parse_mode: "Markdown",
            ...Markup.inlineKeyboard([
                [
                    Markup.button.callback("✅ Verify", "Verify"),
                    Markup.button.callback("Skip", "Skip")
                ],
                [
                    Markup.button.url("🔍 Inspect", `https://www.tiktok.com/@${Accounts.Invalied[INDEX].username}`)
                ]
            ])
        });
        ctx.answerCbQuery("stanley");
    });
    bot.action("Withdraws", async (ctx) => {
        // Get all the list of unverified Accounts
        const Accounts = accountsdb.read();
        // if (INDEX > Accounts.Invalied.length)
        await ctx.reply(`⚠️ *${Accounts.Invalied.length}* Accounts are waiting for verification`, { parse_mode: 'Markdown' });
        await ctx.reply(`🔔 *TikTok Account*\n\n` +
            `*Username:* \`@${Accounts.Invalied[INDEX].username}\`\n` +
            `*Password:* \`${Accounts.Invalied[INDEX].password}\`\n` +
            `*Email:* \`${Accounts.Invalied[INDEX].email}\`\n` +
            `*Password 2:* \`${Accounts.Invalied[INDEX].password_2}\``, {
            parse_mode: "Markdown",
            ...Markup.inlineKeyboard([
                [
                    Markup.button.callback("✅ Verify", "Verify"),
                    Markup.button.callback("Skip", "Skip")
                ],
                [
                    Markup.button.url("🔍 Inspect", `https://www.tiktok.com/@${Accounts.Invalied[INDEX].username}`)
                ]
            ])
        });
        ctx.answerCbQuery("stanley");
    });
    bot.action("Deposits", async (ctx) => {
        // Get all the list of unverified Accounts
        const Accounts = accountsdb.read();
        // if (INDEX > Accounts.Invalied.length)
        await ctx.reply(`⚠️ *${Accounts.Invalied.length}* Accounts are waiting for verification`, { parse_mode: 'Markdown' });
        await ctx.reply(`🔔 *TikTok Account*\n\n` +
            `*Username:* \`@${Accounts.Invalied[INDEX].username}\`\n` +
            `*Password:* \`${Accounts.Invalied[INDEX].password}\`\n` +
            `*Email:* \`${Accounts.Invalied[INDEX].email}\`\n` +
            `*Password 2:* \`${Accounts.Invalied[INDEX].password_2}\``, {
            parse_mode: "Markdown",
            ...Markup.inlineKeyboard([
                [
                    Markup.button.callback("✅ Verify", "Verify"),
                    Markup.button.callback("Skip", "Skip")
                ],
                [
                    Markup.button.url("🔍 Inspect", `https://www.tiktok.com/@${Accounts.Invalied[INDEX].username}`)
                ]
            ])
        });
        ctx.answerCbQuery("stanley");
    });
    bot.action("Verify", async (ctx) => {
        ctx.answerCbQuery("Account has been Verified");
        // Get all the list of unverified Accounts
        const { TKTK } = accountsdb.read();
        TKTK[INDEX].valid = true;
        INDEX += 1;
        await ctx.reply(`🔔 *TikTok Account*\n\n` +
            `*Username:* \`@${TKTK[INDEX].username}\`\n` +
            `*Password:* \`${TKTK[INDEX].password}\`\n` +
            `*Email:* \`${TKTK[INDEX].email}\`\n` +
            `*Password 2:* \`${TKTK[INDEX].password_2}\``, {
            parse_mode: "Markdown",
            ...Markup.inlineKeyboard([
                [
                    Markup.button.callback("✅ Verify", "Verify"),
                    Markup.button.callback("Skip", "Skip")
                ],
                [
                    Markup.button.url("🔍 Inspect", `https://www.tiktok.com/@${TKTK[INDEX].username}`)
                ]
            ])
        });
        const updateDB = accountsdb.read();
        updateDB.TKTK = TKTK;
        accountsdb.write(updateDB);
    });
    bot.action("Skip", async (ctx, next) => {
        ctx.answerCbQuery("Account has been removed");
        if (true) {
            const { TKTK } = accountsdb.read();
            TKTK.splice(INDEX, 1);
            if (INDEX > TKTK.length) {
                await ctx.reply("done");
                return next();
            }
            await ctx.reply(`🔔 *TikTok Account*\n\n` +
                `*Username:* \`@${TKTK[INDEX].username}\`\n` +
                `*Password:* \`${TKTK[INDEX].password}\`\n` +
                `*Email:* \`${TKTK[INDEX].email}\`\n` +
                `*Password 2:* \`${TKTK[INDEX].password_2}\``, {
                parse_mode: "Markdown",
                ...Markup.inlineKeyboard([
                    [
                        Markup.button.callback("✅ Verify", "Verify"),
                        Markup.button.callback("Skip", "Skip")
                    ],
                    [
                        Markup.button.url("🔍 Inspect", `https://www.tiktok.com/@${TKTK[INDEX].username}`)
                    ]
                ])
            });
            const updateDB = accountsdb.read();
            updateDB.TKTK = TKTK;
            accountsdb.write(updateDB);
        }
    });
}
