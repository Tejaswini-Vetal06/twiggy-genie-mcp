import { useEffect, useRef, useState } from 'react';
import { ExternalLink, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { Diet } from '../types';
import { Button, Modal } from './ui';

interface GoogleCredentialResponse {
  credential?: string;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (opts: {
            client_id: string;
            callback: (res: GoogleCredentialResponse) => void;
          }) => void;
          renderButton: (
            el: HTMLElement,
            opts: {
              theme?: string;
              size?: string;
              shape?: string;
              text?: string;
              width?: number;
            },
          ) => void;
        };
      };
    };
  }
}

function GoogleColorG() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.54 5.54 0 0 1-2.4 3.63v3h3.88c2.27-2.09 3.54-5.17 3.54-8.87Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3c-1.08.72-2.46 1.15-4.05 1.15-3.12 0-5.76-2.11-6.7-4.94H1.29v3.1A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.29a12 12 0 0 0 0 10.8l4.01-3.1Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.6l4.01 3.1c.94-2.83 3.58-4.95 6.7-4.95Z"
      />
    </svg>
  );
}

export function GoogleSignInButton({
  label = 'Google',
  profileDefaults,
  onSuccess,
  onError,
  onFallbackAction,
}: {
  label?: string;
  profileDefaults?: { city?: string; diet?: Diet; allergens?: string[]; budget?: number };
  onSuccess: (isNewUser: boolean, name: string) => void;
  onError: (message: string) => void;
  onFallbackAction?: () => void;
}) {
  const { meta, googleLogin } = useAuth();
  const containerRef = useRef<HTMLDivElement>(null);
  const [setupModalOpen, setSetupModalOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const clientId = meta?.auth?.googleEnabled ? meta.auth.googleClientId : null;
  const defaultsRef = useRef(profileDefaults);
  defaultsRef.current = profileDefaults;
  const onSuccessRef = useRef(onSuccess);
  onSuccessRef.current = onSuccess;
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;

  useEffect(() => {
    if (!clientId || !containerRef.current) return;

    let cancelled = false;

    const initGsi = () => {
      if (cancelled || !containerRef.current || !window.google?.accounts?.id) return;
      containerRef.current.innerHTML = '';
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: async (res) => {
          if (!res.credential) {
            onErrorRef.current('Google Sign-In did not return a credential.');
            return;
          }
          setBusy(true);
          try {
            const result = await googleLogin(res.credential, {
              ...defaultsRef.current,
              remember: true,
            });
            onSuccessRef.current(result.isNewUser, result.user.name);
          } catch (err) {
            onErrorRef.current(err instanceof Error ? err.message : 'Google Sign-In failed.');
          } finally {
            setBusy(false);
          }
        },
      });
      window.google.accounts.id.renderButton(containerRef.current, {
        theme: 'outline',
        size: 'large',
        shape: 'pill',
        text: 'signin_with',
      });
    };

    if (window.google?.accounts?.id) {
      initGsi();
      return () => {
        cancelled = true;
      };
    }

    const existing = document.querySelector<HTMLScriptElement>('script[src="https://accounts.google.com/gsi/client"]');
    if (existing) {
      existing.addEventListener('load', initGsi);
      return () => {
        cancelled = true;
        existing.removeEventListener('load', initGsi);
      };
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = initGsi;
    document.head.appendChild(script);

    return () => {
      cancelled = true;
    };
  }, [clientId, googleLogin]);

  if (clientId) {
    return (
      <div className="relative flex min-h-[44px] items-center justify-center">
        <div ref={containerRef} className={busy ? 'pointer-events-none opacity-60' : ''} />
      </div>
    );
  }

  const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';

  return (
    <>
      <button
        type="button"
        onClick={() => setSetupModalOpen(true)}
        className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full border border-[#DDE2E8] bg-white px-4 py-2 text-xs font-extrabold text-[#161616] shadow-2xs transition hover:border-[#8CC63F] hover:bg-[#F1F9E4]"
      >
        <GoogleColorG />
        <span>{label}</span>
      </button>

      <Modal
        open={setupModalOpen}
        onClose={() => setSetupModalOpen(false)}
        title="Enable Real Google Sign-In"
        subtitle="Backend endpoint POST /api/auth/google is ready — add your Google OAuth Web Client ID."
      >
        <div className="space-y-3.5 text-xs leading-relaxed text-[#5C636A]">
          <div className="flex items-start gap-2 rounded-2xl border border-[#C6E49A] bg-[#F1F9E4] p-3 text-[#3E6816]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#5F9920]" />
            <span>
              <strong>Zero fake auth:</strong> Twiggy Genie verifies real Google ID tokens server-side (audience +
              email verification) at <code className="font-mono font-bold">POST /api/auth/google</code> and creates
              isolated Neon PostgreSQL accounts automatically.
            </span>
          </div>

          <ol className="list-decimal space-y-1.5 pl-4 text-[#161616]">
            <li>
              Open{' '}
              <a
                href="https://console.cloud.google.com/apis/credentials"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-extrabold text-[#5F9920] hover:underline"
              >
                Google Cloud Console → Credentials <ExternalLink className="h-3 w-3" />
              </a>{' '}
              and create an <strong>OAuth 2.0 Client ID (Web application)</strong>.
            </li>
            <li>
              Add <code className="rounded bg-[#ECEEF0] px-1.5 py-0.5 font-mono font-bold">{origin}</code> to{' '}
              <strong>Authorized JavaScript origins</strong>.
            </li>
            <li>
              Paste <code className="rounded bg-[#ECEEF0] px-1.5 py-0.5 font-mono font-bold">GOOGLE_CLIENT_ID=...</code>{' '}
              into your <code className="font-mono font-bold">.env</code> (or Render env vars) and restart — the live
              Google Sign-In button activates automatically!
            </li>
          </ol>

          <div className="flex flex-wrap justify-end gap-2 pt-1">
            <Button variant="outline" size="sm" onClick={() => setSetupModalOpen(false)}>
              Close
            </Button>
            {onFallbackAction && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  setSetupModalOpen(false);
                  onFallbackAction();
                }}
              >
                Create Account Now
              </Button>
            )}
          </div>
        </div>
      </Modal>
    </>
  );
}
