export type Diet = 'veg' | 'jain' | 'eggetarian' | 'nonveg';
export type VegType = 'veg' | 'egg' | 'nonveg';
export type OrderStatus =
  | 'PLACED'
  | 'ACCEPTED'
  | 'PREPARING'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'CANCELLED';

export const ORDER_LIFECYCLE: OrderStatus[] = [
  'PLACED',
  'ACCEPTED',
  'PREPARING',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
];

export const CANCELLABLE_STATUSES: ReadonlySet<OrderStatus> = new Set([
  'PLACED',
  'ACCEPTED',
  'PREPARING',
]);

export const HIGH_VALUE_THRESHOLD_INR = 2000;
export const GST_RATE = 0.05;
export const BASE_DELIVERY_FEE_INR = 25;
export const PER_KM_FEE_INR = 6;
export const MAX_DELIVERY_FEE_INR = 95;

export interface CityInfo {
  name: string;
  lat: number;
  lng: number;
  defaultAddress: string;
}

export const SUPPORTED_CITIES: Record<string, CityInfo> = {
  bengaluru: {
    name: 'Bengaluru',
    lat: 12.9716,
    lng: 77.5946,
    defaultAddress: '42 MG Road, Indiranagar, Bengaluru 560038',
  },
  mumbai: {
    name: 'Mumbai',
    lat: 19.076,
    lng: 72.8777,
    defaultAddress: '18 Linking Road, Bandra West, Mumbai 400050',
  },
  delhi: {
    name: 'Delhi',
    lat: 28.6139,
    lng: 77.209,
    defaultAddress: '14 Connaught Place, New Delhi 110001',
  },
  hyderabad: {
    name: 'Hyderabad',
    lat: 17.385,
    lng: 78.4867,
    defaultAddress: '27 Jubilee Hills Road 36, Hyderabad 500033',
  },
  chennai: {
    name: 'Chennai',
    lat: 13.0827,
    lng: 80.2707,
    defaultAddress: '9 Anna Salai, T. Nagar, Chennai 600017',
  },
  pune: {
    name: 'Pune',
    lat: 18.5204,
    lng: 73.8567,
    defaultAddress: '55 FC Road, Shivajinagar, Pune 411004',
  },
};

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

export interface Restaurant {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  description: string;
  lat: number;
  lng: number;
  rating: number;
  openHours: string;
  isOpen: boolean;
  priceBand: number;
}

export interface Dish {
  id: string;
  restaurantId: string;
  name: string;
  vegType: VegType;
  jainFriendly: boolean;
  spiceLevel: number;
  allergens: string[];
  price: number;
  prepMinutes: number;
  rating: number;
}

export interface DishWithMeta extends Dish {
  restaurantName: string;
  restaurantIsOpen: boolean;
  restaurantCity: string;
  cuisine: string;
  distanceKm: number;
  travelMinutes: number;
  etaMinutes: number;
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

export interface OrderTimelineEntry {
  status: OrderStatus;
  at: string;
  note: string;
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
  timeline: OrderTimelineEntry[];
  canCancel: boolean;
  highValueConfirmed: boolean;
  cancelReason?: string | null;
  groupCode?: string | null;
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
