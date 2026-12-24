export function formatInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

export function formatEta(minutes: number): string {
  const low = Math.max(12, Math.round(minutes) - 3);
  const high = Math.max(low + 5, Math.round(minutes) + 4);
  return `${low}-${high} mins`;
}

export function formatDeliveryFee(distanceKm: number): number {
  return Math.min(95, 25 + Math.round(distanceKm * 6));
}

export function getSpiceMeta(level: number): { label: string; colorClass: string; peppers: string } {
  if (level >= 4) {
    return { label: 'Extra Spicy', colorClass: 'text-[#E5484D] bg-[#FDEEEE]', peppers: '🌶️🌶️🌶️' };
  }
  if (level >= 2) {
    return { label: 'Medium Spice', colorClass: 'text-[#D97706] bg-[#FFF7E6]', peppers: '🌶️🌶️' };
  }
  if (level === 1) {
    return { label: 'Mild Spice', colorClass: 'text-[#22A06B] bg-[#EAF8F1]', peppers: '🌶️' };
  }
  return { label: 'No Spice', colorClass: 'text-[#777777] bg-[#F4F1EE]', peppers: '' };
}

export function getRestaurantOfferBadge(restaurantId: string, rating: number): string | null {
  const num = Number.parseInt(restaurantId.replace(/\D/g, ''), 10) || 0;
  if (rating >= 4.5) return 'Top Rated · Free Priority Prep';
  if (num % 4 === 0) return '20% OFF up to ₹100 · Try GENIE20';
  if (num % 3 === 0) return 'Flat ₹50 OFF above ₹299';
  return null;
}

export const POPULAR_FOOD_CATEGORIES: Array<{
  id: string;
  label: string;
  query: string;
  emoji: string;
}> = [
  { id: 'pizza', label: 'Pizza', query: 'pizza', emoji: '🍕' },
  { id: 'burger', label: 'Burger', query: 'burger', emoji: '🍔' },
  { id: 'indian', label: 'Indian', query: 'Indian', emoji: '🍛' },
  { id: 'chinese', label: 'Chinese', query: 'Chinese', emoji: '🍜' },
  { id: 'south-indian', label: 'South Indian', query: 'South Indian', emoji: '🥞' },
  { id: 'biryani', label: 'Biryani', query: 'biryani', emoji: '🍲' },
  { id: 'desserts', label: 'Desserts', query: 'dessert', emoji: '🍨' },
  { id: 'healthy', label: 'Healthy Food', query: 'healthy', emoji: '🥗' },
];
