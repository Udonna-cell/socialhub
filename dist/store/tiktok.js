import { Markup } from 'telegraf';
import { message } from 'telegraf/filters';
import { config } from '../config.js';
import { getSession } from '../types.js';
import { image } from '../assets/image.js';
import { accountsdb } from '../database/accounts.js';
/**
 * Formats a clean, professional order invoice structure
 */
function formatOrderInvoice(order) {
    return [
        `🛒 *ORDER INVOICE*`,
        `— — — — — — — — — — — — — — — —`,
        `📦 *Service:* TikTok ${order.title}`,
        order.detail ? `⚙️ *Specs:* ${order.detail}` : '',
        `🔢 *Quantity:* ${order.quantity.toLocaleString()}`,
        `💵 *Base Price:* $${order.price.toFixed(2)}`,
        `— — — — — — — — — — — — — — — —`,
        `💰 *Total Amount:* $${order.totalCost.toFixed(2)}`,
        `— — — — — — — — — — — — — — — —`,
        `💳 *Please select your preferred payment method below:*`
    ].filter(Boolean).join('\n');
}
export function TikTok(bot) {
    // 1. MAIN MENU
    bot.hears('📱 TikTok Accounts', async (ctx, next) => {
        let TKTKAccouts = accountsdb.read();
        if (TKTKAccouts.TKTK.length == 0) {
            ctx.reply("We are currenty out of TikTok accounts");
            return next();
        }
        const mainMenu = Markup.keyboard([
            ['Autoregister', 'Posting'],
            ['Autoregister 0 Followers']
        ]).resize();
        await ctx.reply('*Pick a TikTok Account type:*', { parse_mode: 'Markdown', ...mainMenu });
    });
    // 2. FLOW A: AUTOREGISTER (Multi-step)
    bot.hears('Autoregister', async (ctx) => {
        const session = getSession(ctx.from?.id.toString());
        session.step = 'TKTK_AR_WAITING_TARGET'; // Track specific sub-state
        // Grouping numbers into 2 rows for cleaner layout on mobile
        const targetMenu = Markup.keyboard([
            ['120', '240', '360'],
            ['480', '600', '720']
        ]).resize();
        await ctx.reply('*Select an account with the following list of followers:*', { parse_mode: 'Markdown', ...targetMenu });
    });
    // 3. FLOW B: AUTOREGISTER 0 FOLLOWERS (Direct to Quantity)
    bot.hears('Autoregister 0 Followers', async (ctx) => {
        const session = getSession(ctx.from?.id.toString());
        session.step = 'TKTK_AR0_WAITING_QTY';
        session.orderData = { title: 'Autoregister 0 Followers', detail: '0 Followers Baseline' };
        const qtyMenu = Markup.keyboard([
            ['20', '30', '40', '50', '60'],
            ['📦 Custom Package']
        ]).resize();
        await ctx.reply('🔢 *Pick a 📦 Package size (Quantity to buy):*', { parse_mode: 'Markdown', ...qtyMenu });
    });
    // 4. FLOW C: POSTING (Multi-step)
    bot.hears('Posting', async (ctx) => {
        const session = getSession(ctx.from?.id.toString());
        session.step = 'TKTK_POSTING_WAITING_REQ';
        const reqMenu = Markup.keyboard([
            ['1kF - 1kL', '1kF - 2kL', '2kF - 4kL'],
            ['2kF - 5kL', '3kF - 7kL', '3kF - 10kL'],
            ['📦 Custom Requirement']
        ]).resize();
        await ctx.reply('📊 *Pick your Follower - Like Requirements:* \n_(e.g., 1kF - 1kL = 1000 Followers & 1000 Likes)_', { parse_mode: 'Markdown', ...reqMenu });
    });
    // 5. TEXT INPUT HANDLER (STATE MACHINE)
    bot.on(message('text'), async (ctx, next) => {
        const userId = ctx.from?.id.toString();
        const session = getSession(userId);
        const input = ctx.message.text.trim();
        if (!session?.step || !session.step.startsWith('TKTK_')) {
            return next();
        }
        // --- SUB-FLOW HANDLERS ---
        // Flow A Mid-step: Captured follower list, now move to package size
        if (session.step === 'TKTK_AR_WAITING_TARGET') {
            session.orderData = { title: 'Autoregister', detail: `Followers: ${input}` };
            session.step = 'TKTK_AR_WAITING_QTY'; // shift state
            // New keyboard layout with package options from 5 to 40
            const qtyMenu = Markup.keyboard([
                ['5', '10', '15', '20'],
                ['25', '30', '35', '40'],
                ['📦 Custom Package']
            ]).resize();
            return await ctx.reply(`*Selected:* ${input} Followers\n\n🔢 *Next, pick a 📦 Package size to buy:*`, { parse_mode: 'Markdown', ...qtyMenu });
        }
        // Flow C Mid-step: Captured reqs, now move to package size
        if (session.step === 'TKTK_POSTING_WAITING_REQ') {
            session.orderData = { title: 'Posting', detail: `Reqs: ${input}` };
            session.step = 'TKTK_POSTING_WAITING_QTY'; // shift state
            const qtyMenu = Markup.keyboard([
                ['10', '20', '50', '100'],
                ['📦 Custom Package']
            ]).resize();
            return await ctx.reply(`*Selected Structure:* ${input}\n\n🔢 *Next, select an order package size (Quantity):*`, { parse_mode: 'Markdown', ...qtyMenu });
        }
        // --- QUANTITY & CHECKOUT PROCESSING ---
        const qtyStates = ['TKTK_AR_WAITING_QTY', 'TKTK_AR0_WAITING_QTY', 'TKTK_POSTING_WAITING_QTY'];
        if (qtyStates.includes(session.step)) {
            if (input === '📦 Custom Package') {
                return await ctx.reply('✍️ Please enter your custom quantity amount as a pure number:');
            }
            const quantity = Number(input);
            if (isNaN(quantity)) {
                return await ctx.reply('⚠️ Invalid quantity. Please tap a menu option or type a number.');
            }
            // Map dynamic configurations pricing structures safely
            let priceKey = 'TKTK_Autoregister_0_Follower';
            if (session.step === 'TKTK_AR_WAITING_QTY')
                priceKey = 'TKTK_Autoregister';
            if (session.step === 'TKTK_POSTING_WAITING_QTY')
                priceKey = 'Posting';
            const unitPrice = config.prices[priceKey] || 0;
            const totalCost = unitPrice * quantity;
            // Compile final internal order profile
            const finalOrder = {
                title: session.orderData?.title || 'TikTok Accounts',
                detail: session.orderData?.detail || '',
                price: unitPrice,
                quantity: quantity,
                totalCost: totalCost
            };
            // Format professional checkout payload
            const checkoutInvoice = formatOrderInvoice(finalOrder);
            // Create professional checkout keyboard array
            const checkoutPaymentMenu = Markup.keyboard([
                ['🏛️ Bank Transfer (NGN)'],
                ['🪙 Cryptocurrency', '💼 Wallet Balance'],
                ['❌ Cancel Order']
            ]).resize();
            // Clear/Shift state out of setup loop to a waiting payment verification phase
            session.step = 'TKTK_AWAITING_PAYMENT';
            session.currentInvoice = finalOrder;
            return await ctx.reply(checkoutInvoice, {
                parse_mode: 'Markdown',
                ...checkoutPaymentMenu
            });
        }
        // --- PAYMENT METHOD SELECTION TRIGGER ---
        if (session.step === 'TKTK_AWAITING_PAYMENT') {
            if (input === '❌ Cancel Order') {
                session.step = 'IDLE';
                session.orderData = null;
                const welcomeMessage = `*Welcome to Our Digital Marketplace!* 🌐

Hello! You’ve reached the *SocialHub* automated storefront. We provide high-quality, ready-to-use accounts:

📦 *Our Inventory:*
• *TikTok Accounts:* High-quality, aged, and niche-specific profiles.
• *Mailing Services:* Reliable email accounts for business or personal use.`;
                await ctx.replyWithPhoto({ source: image("store.png") }, {
                    caption: welcomeMessage,
                    parse_mode: 'Markdown',
                    ...Markup.keyboard([
                        ['📱 TikTok Accounts', '📧 Email Accounts'],
                        ['💬 Contact Support']
                    ]).resize() // This spreads the layout into the extra options object (adds reply_markup)
                });
            }
            if (['🏛️ Bank Transfer (NGN)', '🪙 Cryptocurrency', '💼 Wallet Balance'].includes(input)) {
                session.step = 'PAYMENT_PROCESSED';
                return await ctx.reply(`✅ *You selected:* ${input}\n\nGenerating secure gateway payment address details...`, { parse_mode: 'Markdown' });
            }
        }
    });
}
