import { ApifyClient } from 'apify-client';
import * as path from 'path';
import dotenv from 'dotenv';
dotenv.config();
// Initialize the Apify Client with your API token
const apifyClient = new ApifyClient({
    token: process.env.APIFY_TOKEN,
});
function isValidTikTokFormat(username) {
    const regex = /^[a-zA-Z0-9._]{2,24}$/;
    if (!regex.test(username))
        return false;
    if (username.endsWith('.'))
        return false;
    return true;
}
export function Ads(bot) {
    bot.hears("ADS Verification", async (ctx) => {
        const localImagePath = path.join(process.cwd(), '/src/assets', 'adsBot.png');
        await ctx.replyWithPhoto({ source: localImagePath }, {
            caption: '📝 *TikTok Accounts Verification (Apify Cloud Engine)*\n\nProvide your account bulk lists for validation checks:\n\n*Format:* usernames:password:email:password (separated by space or lines)',
            parse_mode: 'Markdown',
        });
    });
    bot.on("message", async (ctx) => {
        if (!ctx.message || !('text' in ctx.message))
            return;
        if (!process.env.APIFY_TOKEN) {
            return ctx.reply("❌ Configuration error: `APIFY_TOKEN` missing from environment system configurations.");
        }
        const text = ctx.message.text;
        const pattern = /[a-zA-Z0-9._]+:[A-Za-z0-9^&$#@*!]+:[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}:[A-Za-z0-9]+/g;
        const matches = text.match(pattern);
        if (!matches) {
            await ctx.reply("❌ No valid account format detected. Make sure you use the format:\n`username:password:email:password`", { parse_mode: 'Markdown' });
            return;
        }
        const accounts = matches.map(match => {
            const [username, password, email, password_2] = match.split(':');
            return { username, password, email, password_2 };
        });
        await ctx.reply(`🔄 Parsed ${accounts.length} accounts. Spinning up Apify distributed scraping clusters...`);
        // Clean syntax filters before hitting cloud actors to optimize your compute usage
        const cleanUsernames = [];
        const skippedAccounts = [];
        accounts.forEach(acc => {
            if (isValidTikTokFormat(acc.username)) {
                cleanUsernames.push(acc.username.toLowerCase());
            }
            else {
                skippedAccounts.push(acc);
            }
        });
        const validAccounts = [];
        const notFoundAccounts = [...skippedAccounts]; // Syntax failures are auto-dead accounts
        let apiFailures = 0;
        try {
            // Prepare execution inputs for the Apify TikTok Profile Scraper Actor
            const actorInput = {
                profiles: cleanUsernames,
                shouldDownloadVideos: false,
                resultsPerPage: 1
            };
            // Call the Apify actor and await full cloud loop completion execution
            const run = await apifyClient.actor('clockworks/tiktok-profile-scraper').call(actorInput);
            // ✅ FIXED: Using listItems() instead of list() to pull dataset items successfully
            const { items } = await apifyClient.dataset(run.defaultDatasetId).listItems();
            // Map tracked records from results dataset
            const foundUsernamesSet = new Set(items.map((item) => item.username?.toLowerCase().replace('@', '')));
            // Sort items into live vs dead buckets
            accounts.forEach(account => {
                if (isValidTikTokFormat(account.username)) {
                    if (foundUsernamesSet.has(account.username.toLowerCase())) {
                        validAccounts.push(account);
                    }
                    else {
                        notFoundAccounts.push(account);
                    }
                }
            });
        }
        catch (apifyError) {
            console.error("Apify Actor Runtime Core Exception:", apifyError);
            apiFailures = accounts.length - skippedAccounts.length;
        }
        // --- REPORT GENERATION ENGINE ---
        const notFoundUsernamesText = notFoundAccounts.length > 0
            ? notFoundAccounts.map(acc => `❌ \`${acc.username}\``).join('\n')
            : "None! All account handles exist.";
        const validUsernamesText = validAccounts.length > 0
            ? validAccounts.map(acc => `✅ \`${acc.username}\``).join('\n')
            : "None";
        await ctx.reply(`📊 *Apify Cloud Verification Audit Report*

*⚠️ Usernames NOT Found on TikTok:*
${notFoundUsernamesText}

*✨ Active/Valid Handles Found:*
${validUsernamesText}

📈 *Summary Matrix:*
• Total Processed: \`${accounts.length}\`
• Total Not Found (Dead): \`${notFoundAccounts.length}\`
• Total Valid (Live): \`${validAccounts.length}\`
• Proxy/Cloud API Failures: \`${apiFailures}\``, { parse_mode: 'Markdown' });
    });
}
