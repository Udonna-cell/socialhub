import { Telegraf, Markup, Context } from 'telegraf';
import { config } from '../config.js';
import { db } from '../database/db.js';
import { getSession } from '../types.js';
import { image } from '../assets/image.js';

export const storeMenu = Markup.keyboard([
  ['📱 TikTok Accounts', '📧 Email Accounts'],
  ['💬 Contact Support']
]).resize();

export function store(bot: Telegraf<Context>) {
  bot.hears('🛍️ Store', async (ctx) => {
    const welcomeMessage = `*Welcome to Our Digital Marketplace!* 🌐

Hello! You’ve reached the *SocialHub* automated storefront. We provide high-quality, ready-to-use accounts:

📦 *Our Inventory:*
• *TikTok Accounts:* High-quality, aged, and niche-specific profiles.
• *Mailing Services:* Reliable email accounts for business or personal use.`;

    await ctx.replyWithPhoto(
      { source: image("store.png") },
      {
        caption: welcomeMessage,
        parse_mode: 'Markdown',
        ...storeMenu // This spreads the layout into the extra options object (adds reply_markup)
      }
    );
  });
}

