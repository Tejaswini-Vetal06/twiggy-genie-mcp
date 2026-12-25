import { generateOpaqueId, type UserProfile } from '@twiggy/shared';
import { config } from '../config.js';
import type { TwiggyDb } from '../db/index.js';

export type CouponDiscountType = 'FLAT' | 'PERCENT' | 'FREE_DELIVERY';

export interface UserCouponView {
  id: string;
  code: string;
  title: string;
  description: string;
  discountType: CouponDiscountType;
  discountValue: number;
  maxDiscount: number;
  minOrder: number;
  source: string;
  sourceOrderId: string | null;
  usedOrderId: string | null;
  expiresAt: string;
  createdAt: string;
  isExpired: boolean;
  isUsed: boolean;
}

export interface RewardsSummaryView {
  referralCode: string;
  referralUrl: string;
  rewardPerReferralInr: number;
  totalReferrals: number;
  totalEarnedInr: number;
  coupons: UserCouponView[];
  recentReferrals: Array<{
    referredName: string;
    rewardAmount: number;
    createdAt: string;
  }>;
}

interface DbCouponRow {
  id: string;
  user_id: string;
  code: string;
  title: string;
  description: string;
  discount_type: CouponDiscountType;
  discount_value: number;
  max_discount: number;
  min_order: number;
  source: string;
  source_order_id: string | null;
  used_order_id: string | null;
  expires_at: string;
  created_at: string;
}

export function getUserReferralCode(user: Pick<UserProfile, 'id' | 'name'>): string {
  const cleanName = user.name.replace(/[^a-zA-Z]/g, '').toUpperCase().slice(0, 4) || 'GENI';
  const idTail = user.id.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(-4) || '0001';
  return `TWG-${cleanName}${idTail}`;
}

function mapCouponRow(row: DbCouponRow): UserCouponView {
  const now = Date.now();
  return {
    id: row.id,
    code: row.code,
    title: row.title,
    description: row.description,
    discountType: row.discount_type,
    discountValue: Number(row.discount_value),
    maxDiscount: Number(row.max_discount),
    minOrder: Number(row.min_order),
    source: row.source,
    sourceOrderId: row.source_order_id,
    usedOrderId: row.used_order_id,
    expiresAt: row.expires_at,
    createdAt: row.created_at,
    isExpired: new Date(row.expires_at).getTime() < now,
    isUsed: Boolean(row.used_order_id),
  };
}

const POST_ORDER_REWARDS: Array<{
  prefix: string;
  title: string;
  description: string;
  discountType: CouponDiscountType;
  discountValue: number;
  maxDiscount: number;
  minOrder: number;
}> = [
  {
    prefix: 'GENIE50',
    title: 'Flat ₹50 OFF Next Order',
    description: 'Unlocked after your order! Save ₹50 on your next order above ₹199.',
    discountType: 'FLAT',
    discountValue: 50,
    maxDiscount: 50,
    minOrder: 199,
  },
  {
    prefix: 'FEAST15',
    title: '15% OFF Up to ₹100',
    description: 'Post-order celebration reward! Get 15% off (up to ₹100) on orders ≥ ₹249.',
    discountType: 'PERCENT',
    discountValue: 15,
    maxDiscount: 100,
    minOrder: 249,
  },
  {
    prefix: 'FREEDEL',
    title: 'Free Delivery Reward',
    description: 'Enjoy ₹0 delivery fee on your next meal above ₹149.',
    discountType: 'FREE_DELIVERY',
    discountValue: 100,
    maxDiscount: 60,
    minOrder: 149,
  },
  {
    prefix: 'PARTY75',
    title: 'Flat ₹75 OFF Feast Coupon',
    description: 'Special bonus reward! Save ₹75 on your next order above ₹349.',
    discountType: 'FLAT',
    discountValue: 75,
    maxDiscount: 75,
    minOrder: 349,
  },
];

export async function issuePostOrderRewardCoupon(
  db: TwiggyDb,
  user: UserProfile,
  orderId: string,
): Promise<UserCouponView> {
  // Idempotent: return existing coupon if already issued for this order
  const existing = await db.queryOne<DbCouponRow>(
    `SELECT * FROM user_coupons WHERE user_id = $1 AND source_order_id = $2 LIMIT 1`,
    [user.id, orderId],
  );
  if (existing) return mapCouponRow(existing);

  const countRow = await db.queryOne<{ c: number }>(
    `SELECT COUNT(*)::int AS c FROM user_coupons WHERE user_id = $1 AND source = 'POST_ORDER'`,
    [user.id],
  );
  const reward = POST_ORDER_REWARDS[Number(countRow?.c ?? 0) % POST_ORDER_REWARDS.length];
  const suffix = orderId.replace(/[^A-Z0-9]/gi, '').slice(-4).toUpperCase();
  const code = `${reward.prefix}-${suffix}`;
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000).toISOString();
  const id = generateOpaqueId('cpn', 6);

  await db.execute(
    `INSERT INTO user_coupons (
       id, user_id, code, title, description, discount_type, discount_value,
       max_discount, min_order, source, source_order_id, expires_at, created_at
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'POST_ORDER', $10, $11, $12)`,
    [
      id,
      user.id,
      code,
      reward.title,
      reward.description,
      reward.discountType,
      reward.discountValue,
      reward.maxDiscount,
      reward.minOrder,
      orderId,
      expiresAt,
      now.toISOString(),
    ],
  );

  const created = await db.queryOne<DbCouponRow>(`SELECT * FROM user_coupons WHERE id = $1`, [id]);
  return mapCouponRow(created!);
}

export async function ensureWelcomeCoupon(db: TwiggyDb, user: UserProfile): Promise<void> {
  const existing = await db.queryOne<{ id: string }>(
    `SELECT id FROM user_coupons WHERE user_id = $1 LIMIT 1`,
    [user.id],
  );
  if (existing) return;

  const now = new Date();
  const expiresAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString();
  await db.execute(
    `INSERT INTO user_coupons (
       id, user_id, code, title, description, discount_type, discount_value,
       max_discount, min_order, source, source_order_id, expires_at, created_at
     ) VALUES ($1, $2, 'TWIGGY50', 'Welcome Offer: Flat ₹50 OFF', 'Save ₹50 on your order above ₹199!', 'FLAT', 50, 50, 199, 'WELCOME', NULL, $3, $4)`,
    [generateOpaqueId('cpn', 6), user.id, expiresAt, now.toISOString()],
  );
}

export async function applySignupReferral(
  db: TwiggyDb,
  newUser: UserProfile,
  rawReferralCode?: string | null,
): Promise<{ applied: boolean; referrerName?: string; couponCode?: string }> {
  const code = rawReferralCode?.trim().toUpperCase();
  if (!code || code.length < 6) return { applied: false };

  const candidates = await db.query<{ id: string; name: string }>(`SELECT id, name FROM users WHERE id <> $1`, [
    newUser.id,
  ]);
  const referrer = candidates.find((u) => getUserReferralCode(u) === code);
  if (!referrer) return { applied: false };

  const now = new Date();
  const expiresAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString();
  const refSuffix = generateOpaqueId('', 2).replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(0, 4) || '100';

  await db.execute(
    `INSERT INTO referrals (id, referrer_user_id, referred_user_id, referral_code, reward_amount, created_at)
     VALUES ($1, $2, $3, $4, 100, $5)`,
    [generateOpaqueId('ref', 6), referrer.id, newUser.id, code, now.toISOString()],
  );

  // Reward 1: ₹100 OFF coupon for the referrer
  const referrerCoupon = `REFER100-${refSuffix}`;
  await db.execute(
    `INSERT INTO user_coupons (
       id, user_id, code, title, description, discount_type, discount_value,
       max_discount, min_order, source, source_order_id, expires_at, created_at
     ) VALUES ($1, $2, $3, 'Refer & Earn Bonus: ₹100 OFF', $4, 'FLAT', 100, 100, 249, 'REFERRAL_BONUS', NULL, $5, $6)`,
    [
      generateOpaqueId('cpn', 6),
      referrer.id,
      referrerCoupon,
      `Earned because ${newUser.name} joined using your invite link! Valid on orders ≥ ₹249.`,
      expiresAt,
      now.toISOString(),
    ],
  );

  // Reward 2: ₹100 OFF welcome referral coupon for the newly joined friend
  const friendCoupon = `FRIEND100-${refSuffix}`;
  await db.execute(
    `INSERT INTO user_coupons (
       id, user_id, code, title, description, discount_type, discount_value,
       max_discount, min_order, source, source_order_id, expires_at, created_at
     ) VALUES ($1, $2, $3, 'Friend Invite Gift: ₹100 OFF', $4, 'FLAT', 100, 100, 249, 'REFERRAL_BONUS', NULL, $5, $6)`,
    [
      generateOpaqueId('cpn', 6),
      newUser.id,
      friendCoupon,
      `Welcome gift from ${referrer.name}'s invite! Save ₹100 on your order ≥ ₹249.`,
      expiresAt,
      now.toISOString(),
    ],
  );

  return { applied: true, referrerName: referrer.name, couponCode: friendCoupon };
}

export async function getOrderUnlockedReward(
  db: TwiggyDb,
  user: UserProfile,
  orderId: string,
): Promise<{
  coupon: UserCouponView | null;
  referralCode: string;
  referralUrl: string;
  rewardPerReferralInr: number;
}> {
  const row = await db.queryOne<DbCouponRow>(
    `SELECT * FROM user_coupons WHERE user_id = $1 AND UPPER(source_order_id) = UPPER($2) LIMIT 1`,
    [user.id, orderId.trim()],
  );
  const referralCode = getUserReferralCode(user);
  return {
    coupon: row ? mapCouponRow(row) : null,
    referralCode,
    referralUrl: `${config.publicBaseUrl}/signup?ref=${encodeURIComponent(referralCode)}`,
    rewardPerReferralInr: 100,
  };
}

export async function getUserRewardsSummary(db: TwiggyDb, user: UserProfile): Promise<RewardsSummaryView> {
  await ensureWelcomeCoupon(db, user);

  const referralCode = getUserReferralCode(user);
  const referralUrl = `${config.publicBaseUrl}/signup?ref=${encodeURIComponent(referralCode)}`;

  const couponRows = await db.query<DbCouponRow>(
    `SELECT * FROM user_coupons WHERE user_id = $1 ORDER BY created_at DESC LIMIT 30`,
    [user.id],
  );

  const refRows = await db.query<{ referred_name: string; reward_amount: number; created_at: string }>(
    `SELECT u.name AS referred_name, r.reward_amount, r.created_at
     FROM referrals r
     JOIN users u ON u.id = r.referred_user_id
     WHERE r.referrer_user_id = $1
     ORDER BY r.created_at DESC
     LIMIT 20`,
    [user.id],
  );

  const totalEarnedInr = refRows.reduce((sum, r) => sum + Number(r.reward_amount), 0);

  return {
    referralCode,
    referralUrl,
    rewardPerReferralInr: 100,
    totalReferrals: refRows.length,
    totalEarnedInr,
    coupons: couponRows.map(mapCouponRow),
    recentReferrals: refRows.map((r) => ({
      referredName: r.referred_name,
      rewardAmount: Number(r.reward_amount),
      createdAt: r.created_at,
    })),
  };
}

export async function validateUserCoupon(
  db: TwiggyDb,
  user: UserProfile,
  rawCode: string,
  subtotal: number,
  deliveryFee = 0,
): Promise<{
  valid: boolean;
  code: string;
  discountAmount: number;
  title?: string;
  message: string;
}> {
  const code = rawCode.trim().toUpperCase();
  if (!code) {
    return { valid: false, code: '', discountAmount: 0, message: 'Enter a coupon code to apply.' };
  }

  await ensureWelcomeCoupon(db, user);

  const row = await db.queryOne<DbCouponRow>(
    `SELECT * FROM user_coupons WHERE user_id = $1 AND UPPER(code) = UPPER($2) ORDER BY created_at DESC LIMIT 1`,
    [user.id, code],
  );

  if (!row) {
    return {
      valid: false,
      code,
      discountAmount: 0,
      message: `Coupon "${code}" was not found in your unlocked rewards. Check Group & Rewards for your active codes!`,
    };
  }

  const coupon = mapCouponRow(row);
  if (coupon.isUsed) {
    return { valid: false, code: coupon.code, discountAmount: 0, message: `Coupon "${coupon.code}" has already been redeemed.` };
  }
  if (coupon.isExpired) {
    return { valid: false, code: coupon.code, discountAmount: 0, message: `Coupon "${coupon.code}" has expired.` };
  }
  if (subtotal < coupon.minOrder) {
    return {
      valid: false,
      code: coupon.code,
      discountAmount: 0,
      message: `Add ₹${Math.max(1, coupon.minOrder - subtotal)} more to use "${coupon.code}" (min order ₹${coupon.minOrder}).`,
    };
  }

  let discountAmount = 0;
  if (coupon.discountType === 'FLAT') {
    discountAmount = Math.min(subtotal, coupon.discountValue, coupon.maxDiscount);
  } else if (coupon.discountType === 'PERCENT') {
    discountAmount = Math.min(Math.round((subtotal * coupon.discountValue) / 100), coupon.maxDiscount);
  } else if (coupon.discountType === 'FREE_DELIVERY') {
    discountAmount = Math.min(Math.max(0, deliveryFee), coupon.maxDiscount);
  }

  return {
    valid: true,
    code: coupon.code,
    discountAmount,
    title: coupon.title,
    message: `Applied ${coupon.code}: You save ₹${discountAmount}! (${coupon.title})`,
  };
}
