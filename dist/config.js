import dotenv from 'dotenv';
dotenv.config();
if (!process.env.BOT_TOKEN) {
    console.error("❌ Error: BOT_TOKEN is missing in .env configurations");
    process.exit(1);
}
export const config = {
    NAME: process.env.NAME,
    BOT_TOKEN: process.env.BOT_TOKEN,
    ADMIN_IDS: (process.env.ADMIN_IDS || '').split(','),
    RATES: {
        FOLLOW: 0.0012,
        LIKE: 0.0005,
        COMMENT: 0.001,
        VIEW: 0.0002,
        REFERRAL: 0.0001
    },
    MIN_WITHDRAWAL: 0.024,
    Dollar: 1380,
    prices: {
        TKTK_Autoregister: 0.27,
        TKTK_Posting: [],
        TKTK_Autoregister_0_Follower: 0.05
    }
};
