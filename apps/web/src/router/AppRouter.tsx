import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '../components/layout/AppShell';
import { GenieMascot } from '../components/ui';
import { ProtectedRoute } from './ProtectedRoute';

const SplashPage = lazy(() => import('../pages/SplashPage').then((m) => ({ default: m.SplashPage })));
const OnboardingPage = lazy(() => import('../pages/OnboardingPage').then((m) => ({ default: m.OnboardingPage })));
const LoginPage = lazy(() => import('../pages/LoginPage').then((m) => ({ default: m.LoginPage })));
const SignupPage = lazy(() => import('../pages/SignupPage').then((m) => ({ default: m.SignupPage })));
const AssistantPage = lazy(() => import('../pages/AssistantPage').then((m) => ({ default: m.AssistantPage })));
const RestaurantsPage = lazy(() => import('../pages/RestaurantsPage').then((m) => ({ default: m.RestaurantsPage })));
const RestaurantDetailPage = lazy(() =>
  import('../pages/RestaurantDetailPage').then((m) => ({ default: m.RestaurantDetailPage })),
);
const FoodDetailPage = lazy(() => import('../pages/FoodDetailPage').then((m) => ({ default: m.FoodDetailPage })));
const CartPage = lazy(() => import('../pages/CartPage').then((m) => ({ default: m.CartPage })));
const CheckoutPage = lazy(() => import('../pages/CheckoutPage').then((m) => ({ default: m.CheckoutPage })));
const OrdersHistoryPage = lazy(() =>
  import('../pages/OrdersHistoryPage').then((m) => ({ default: m.OrdersHistoryPage })),
);
const OrderTrackingPage = lazy(() =>
  import('../pages/OrderTrackingPage').then((m) => ({ default: m.OrderTrackingPage })),
);
const FavouritesPage = lazy(() => import('../pages/FavouritesPage').then((m) => ({ default: m.FavouritesPage })));
const RewardsPage = lazy(() => import('../pages/RewardsPage').then((m) => ({ default: m.RewardsPage })));
const ProfilePage = lazy(() => import('../pages/ProfilePage').then((m) => ({ default: m.ProfilePage })));
const SettingsSupportPage = lazy(() =>
  import('../pages/SettingsSupportPage').then((m) => ({ default: m.SettingsSupportPage })),
);

function RouteLoadingFallback() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 px-4 text-center">
      <GenieMascot size={64} />
      <span className="text-xs font-bold text-[#777777]">Loading Twiggy Genie...</span>
    </div>
  );
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <Suspense fallback={<RouteLoadingFallback />}>
        <Routes>
          {/* Entry & Public Auth Flow */}
          <Route path="/" element={<SplashPage />} />
          <Route path="/splash" element={<SplashPage />} />
          <Route path="/onboarding" element={<OnboardingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignupPage />} />

          {/* Protected Authenticated Routes */}
          <Route element={<ProtectedRoute />}>
            <Route element={<AppShell />}>
              <Route path="/home" element={<Navigate to="/assistant" replace />} />
              <Route path="/assistant" element={<AssistantPage />} />
              <Route path="/restaurants" element={<RestaurantsPage />} />
              <Route path="/restaurants/:id" element={<RestaurantDetailPage />} />
              <Route path="/dishes/:id" element={<FoodDetailPage />} />
              <Route path="/cart" element={<CartPage />} />
              <Route path="/checkout" element={<CheckoutPage />} />
              <Route path="/orders" element={<OrdersHistoryPage />} />
              <Route path="/orders/:id" element={<OrderTrackingPage />} />
              <Route path="/favourites" element={<FavouritesPage />} />
              <Route path="/rewards" element={<RewardsPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/settings" element={<SettingsSupportPage />} />
            </Route>
          </Route>

          {/* Fallback unknown URLs to starting Splash entry */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
