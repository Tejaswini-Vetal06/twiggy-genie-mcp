import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '../components/layout/AppShell';
import { GenieMascot } from '../components/ui';
import { ProtectedRoute } from './ProtectedRoute';

const LoginPage = lazy(() => import('../pages/LoginPage').then((m) => ({ default: m.LoginPage })));
const SignupPage = lazy(() => import('../pages/SignupPage').then((m) => ({ default: m.SignupPage })));
const AssistantPage = lazy(() => import('../pages/AssistantPage').then((m) => ({ default: m.AssistantPage })));
const RestaurantsPage = lazy(() => import('../pages/RestaurantsPage').then((m) => ({ default: m.RestaurantsPage })));
const RestaurantDetailPage = lazy(() =>
  import('../pages/RestaurantDetailPage').then((m) => ({ default: m.RestaurantDetailPage })),
);
const OrdersHistoryPage = lazy(() =>
  import('../pages/OrdersHistoryPage').then((m) => ({ default: m.OrdersHistoryPage })),
);
const OrderTrackingPage = lazy(() =>
  import('../pages/OrderTrackingPage').then((m) => ({ default: m.OrderTrackingPage })),
);
const ProfilePage = lazy(() => import('../pages/ProfilePage').then((m) => ({ default: m.ProfilePage })));

function RouteLoadingFallback() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 px-4 text-center">
      <GenieMascot size={64} />
      <span className="text-xs font-bold text-[#6F5442]">Loading Twiggy Genie...</span>
    </div>
  );
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <Suspense fallback={<RouteLoadingFallback />}>
        <Routes>
          {/* Public Auth */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignupPage />} />

          {/* Protected Chatbot Routes (trimmed — no extra splash/onboarding/favourites/rewards/settings/cart/checkout pages) */}
          <Route element={<ProtectedRoute />}>
            <Route element={<AppShell />}>
              <Route path="/" element={<Navigate to="/assistant" replace />} />
              <Route path="/assistant" element={<AssistantPage />} />
              <Route path="/restaurants" element={<RestaurantsPage />} />
              <Route path="/restaurants/:id" element={<RestaurantDetailPage />} />
              <Route path="/orders" element={<OrdersHistoryPage />} />
              <Route path="/orders/:id" element={<OrderTrackingPage />} />
              <Route path="/profile" element={<ProfilePage />} />
            </Route>
          </Route>

          {/* Redirect any legacy/unknown routes straight to Ask Twiggy AI */}
          <Route path="*" element={<Navigate to="/assistant" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
