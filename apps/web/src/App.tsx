import { useEffect } from 'react';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { ChatProvider } from './context/ChatContext';
import { PreferencesProvider } from './context/PreferencesContext';
import { ToastProvider } from './context/ToastContext';
import { AppRouter } from './router/AppRouter';

export function App() {
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const code = new URLSearchParams(window.location.search).get('group');
    if (code) {
      sessionStorage.setItem('twiggy_pending_group', code.toUpperCase());
    }
  }, []);

  return (
    <ToastProvider>
      <AuthProvider>
        <PreferencesProvider>
          <CartProvider>
            <ChatProvider>
              <AppRouter />
            </ChatProvider>
          </CartProvider>
        </PreferencesProvider>
      </AuthProvider>
    </ToastProvider>
  );
}
