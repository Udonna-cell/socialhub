export interface UserData {
  telegramId: string;
  username: string;
  tiktokUsername: string;
  tiktokStatus: 'unregistered' | 'pending_verification' | 'pending' | 'approved';
  verificationToken: string;
  balance: number;
  walletAddress: string;
  referredBy?: string;
  referralCount: number;
}

export interface TaskData {
  id: string;
  type: 'follow' | 'like' | 'comment' | 'view';
  targetUrl: string;
  reward: number;
  maxSlots: number;
  completedSlots: number;
  active: boolean;
}

export interface SubmissionData {
  id: string;
  userId: string;
  taskId: string;
  proofUrl?: string;
  status: 'pending' | 'approved' | 'rejected';
  submittedAt: string;
}

export interface WithdrawalData {
  id: string;
  userId: string;
  amount: number;
  walletAddress: string;
  status: 'pending' | 'success' | 'rejected';
  timestamp: string;
}

export interface AuditLog {
  timestamp: string;
  adminId: string;
  action: string;
  details: string;
}

export interface UserSession {
  step:
  | 'IDLE'
  | 'AWAITING_TIKTOK_USERNAME'
  | 'AWAITING_WITHDRAWAL_AMOUNT'
  | 'AWAITING_WALLET_ADDRESS'
  | 'ADMIN_TASK_TYPE'
  | 'ADMIN_TASK_LINK'
  | 'ADMIN_TASK_REWARD'
  | 'ADMIN_TASK_SLOTS'
  | 'AWAITING_SCREENSHOT'
  | 'ADMIN_BROADCAST_TEXT'
  | 'ADMIN_TARGET_USER_ID'
  | 'ADMIN_TARGET_USER_TEXT'
  | 'ADMIN_USER_SEARCH_QUERY'
  | 'ADMIN_Accounts_Adding'
  | 'TKTK_Autoregister'
  | 'TKTK_Posting'
  | 'TKTK_Autoregister_0_Follower'
  | 'Creating_Account'
  | 'TKTK_AR_WAITING_TARGET'
  | 'TKTK_POSTING_WAITING_QTY'
  | 'TKTK_AR0_WAITING_QTY'
  | 'TKTK_POSTING_WAITING_REQ'
  | 'ADMIN_Email_Adding'
  | 'AWAITING_DEPOSIT_AMOUNT'
  | 'TKTK_AR_WAITING_QTY'
  | 'AWAITING_DEPOSIT_METHOD'
  | 'AWAITING_CRYPTO_ASSET'
  | 'TKTK_AWAITING_PAYMENT'   // <-- Added for TikTok store flow
  | 'PAYMENT_PROCESSED'       // <-- Added for TikTok store flow
  | `ADMIN_REPLYING_FOR_TX_${string}`;

  depositAmount?: string | number;
  orderData?: any;            // <-- Added to fix property 'orderData' errors (change 'any' to a specific interface if you have one)
  currentInvoice?: any;       // <-- Added to fix property 'currentInvoice' errors (change 'any' to a specific interface if you have one)

  meta?: {
    subStep?: 'WAITING_TARGET' | 'WAITING_REQ' | 'WAITING_QTY' | 'AWAITING_PAYMENT';
    title?: string;
    detail?: string;
    price?: number;
    quantity?: number;
    totalCost?: number;
    [key: string]: any;
    withdrawalAmount?: number;
    taskId?: string;
  };
  Index?: number;
  activeEmail?: {
    email: string;
    password: string;
    username: string;
  };
  currentCreatingAccount?: {
    username: string;
    password: string;
    email: string;
    password_2: string;
  }
}

export const sessions = new Map<string, UserSession>();

export function getSession(userId: string): UserSession {
  if (!sessions.has(userId)) {
    sessions.set(userId, { step: 'IDLE' });
  }
  return sessions.get(userId)!;
}
