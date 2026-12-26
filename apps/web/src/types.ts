export type Diet = 'veg' | 'jain' | 'eggetarian' | 'nonveg';
export type VegType = 'veg' | 'egg' | 'nonveg';
export type OrderStatus =
  | 'PLACED'
  | 'ACCEPTED'
  | 'PREPARING'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'CANCELLED';

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  address: string;
  city: string;
  lat: number;
  lng: number;
  diet: Diet;
  allergens: string[];
  budget: number;
  isEval: boolean;
  createdAt: string;
}

export interface RestaurantSampleDish {
  id: string;
  name: string;
  price: number;
  spiceLevel: number;
  vegType: VegType;
  jainFriendly: boolean;
  etaMinutes: number;
  rating: number;
}

export interface RestaurantItem {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  description: string;
  sanitizedDescription: string;
  injectionDetected: boolean;
  securityNote?: string;
  rating: number;
  openHours: string;
  isOpen: boolean;
  priceBand: number;
  distanceKm: number;
  etaMinutes: number;
  safeDishCount: number;
  totalDishCount: number;
  minSafePrice: number | null;
  sampleSafeDishes?: RestaurantSampleDish[];
}

export interface DishItem {
  id: string;
  restaurantId: string;
  restaurantName: string;
  restaurantIsOpen: boolean;
  name: string;
  vegType: VegType;
  jainFriendly: boolean;
  spiceLevel: number;
  allergens: string[];
  price: number;
  prepMinutes: number;
  travelMinutes: number;
  etaMinutes: number;
  rating: number;
  safeForUser: boolean;
  blockedReasons: string[];
}

export interface CartItemView {
  dishId: string;
  restaurantId: string;
  restaurantName: string;
  restaurantIsOpen: boolean;
  name: string;
  vegType: VegType;
  jainFriendly: boolean;
  spiceLevel: number;
  allergens: string[];
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  prepMinutes: number;
  etaMinutes: number;
  notes?: string;
  safeForUser: boolean;
  blockedReasons: string[];
}

export interface CartSummary {
  items: CartItemView[];
  itemCount: number;
  restaurantIds: string[];
  subtotal: number;
  deliveryFee: number;
  gst: number;
  total: number;
  estimatedEtaMinutes: number;
  maxDistanceKm: number;
  exceedsUserBudget: boolean;
  userBudget: number;
  requiresHighValueReconfirmation: boolean;
  highValueThreshold: number;
  hasClosedRestaurant: boolean;
  hasSafetyViolation: boolean;
  safetyIssues: string[];
}

export interface OrderPreview extends CartSummary {
  confirmationId: string;
  expiresAt: string;
  deliveryAddress: string;
  dietVerified: boolean;
  allergensVerified: boolean;
  warnings: string[];
}

export type PaymentMethod = 'COD' | 'UPI' | 'CARD' | 'PLUXEE';
export type PaymentStatus = 'COD_PENDING' | 'UNVERIFIED_DEMO' | 'DEMO_PAID';

export interface OrderView {
  id: string;
  userId: string;
  status: OrderStatus;
  items: CartItemView[];
  subtotal: number;
  deliveryFee: number;
  gst: number;
  total: number;
  estimatedEtaMinutes: number;
  remainingMinutes: number;
  deliveryAddress: string;
  restaurantNames: string[];
  timeline: Array<{ status: OrderStatus; at: string; note: string }>;
  canCancel: boolean;
  highValueConfirmed: boolean;
  cancelReason?: string | null;
  paymentMethod?: PaymentMethod;
  paymentStatus?: PaymentStatus;
  paymentProofName?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ToolTraceEvent {
  id: string;
  toolName: string;
  args: Record<string, unknown>;
  resultSummary: string;
  result?: unknown;
  status: 'ok' | 'blocked' | 'error';
  guardrailCode?: string;
  injectionNeutralized?: boolean;
  durationMs: number;
}

export interface QuickActionButton {
  label: string;
  value: string;
}

export interface SavedDishOption {
  index: number;
  dishId: string;
  dishName: string;
  restaurantId: string;
  restaurantName: string;
  price: number;
  etaMinutes: number;
  spiceLevel?: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt?: string;
  toolTraces?: ToolTraceEvent[];
  preview?: OrderPreview | null;
  order?: OrderView | null;
  quickActions?: QuickActionButton[];
  options?: SavedDishOption[];
  meta?: {
    provider?: string;
    model?: string;
    latencyMs?: number;
    toolCalls?: number;
    estimatedCostUsd?: number;
    highValueGate?: boolean;
  };
  streaming?: boolean;
}

export interface SuggestionsResponse {
  mealSlot: string;
  weather: { temperatureC: number; condition: string; isRainy: boolean; isHot: boolean; source: string };
  headline: string;
  promptSuggestion: string;
  usual: { dishId: string; name: string; restaurantName: string; price: number; prompt: string } | null;
  picks: Array<{
    dishId: string;
    dishName: string;
    restaurantId: string;
    restaurantName: string;
    price: number;
    etaMinutes: number;
    spiceLevel: number;
    reason: string;
  }>;
  llm: { provider: string; model: string };
}

export interface GroupOrderView {
  code: string;
  title: string;
  city: string;
  status: 'OPEN' | 'CHECKED_OUT' | 'CANCELLED';
  hostUserId: string;
  items: Array<{
    id: string;
    participantName: string;
    dishId: string;
    dishName: string;
    restaurantId: string;
    restaurantName: string;
    vegType: VegType;
    unitPrice: number;
    quantity: number;
    lineTotal: number;
  }>;
  participantTotals: Record<string, number>;
  subtotal: number;
  deliveryFee: number;
  gst: number;
  total: number;
  requiresHighValueReconfirmation: boolean;
}

export interface UserCouponView {
  id: string;
  code: string;
  title: string;
  description: string;
  discountType: 'FLAT' | 'PERCENT' | 'FREE_DELIVERY';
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

export interface OrderUnlockedReward {
  coupon: UserCouponView | null;
  referralCode: string;
  referralUrl: string;
  rewardPerReferralInr: number;
}

export interface MetaInfo {
  cities: Array<{ name: string; defaultAddress: string }>;
  cuisines: string[];
  allergens: string[];
  diets: Diet[];
  llm: { provider: string; model: string };
  voice?: { serverStt: boolean };
  auth?: { googleEnabled: boolean; googleClientId: string | null };
  publicBaseUrl: string;
}

export interface SavedAddress {
  id: string;
  label: 'Home' | 'Work' | 'Other';
  fullAddress: string;
  landmark?: string;
  contactNumber?: string;
  isDefault?: boolean;
}

export interface NotificationPrefs {
  orderUpdates: boolean;
  offersAndDeals: boolean;
  aiRecommendations: boolean;
  soundEffects: boolean;
}

export interface FavouriteRestaurantEntry {
  id: string;
  name: string;
  cuisine: string;
  city: string;
  rating: number;
  etaMinutes: number;
  openHours: string;
  isOpen: boolean;
}

export interface FavouriteDishEntry {
  id: string;
  restaurantId: string;
  restaurantName: string;
  name: string;
  price: number;
  vegType: VegType;
  spiceLevel: number;
  rating: number;
  etaMinutes: number;
}
