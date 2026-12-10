import React, { useState } from 'react';
import { CheckCircle2, Lock, ShieldCheck } from 'lucide-react';
import { User } from 'firebase/auth';
import { FirebaseConnectionState } from '../firebase';
import { NavPage } from '../types/mineagain';
import { MineAgainLogo } from './MineAgainLogo';

interface AuthPageProps {
  user: User | null;
  firebaseStatus: FirebaseConnectionState;
  onGoogleSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onNavigate: (page: NavPage) => void;
}

export const AuthPage: React.FC<AuthPageProps> = ({
  user,
  firebaseStatus,
  onGoogleSignIn,
  onSignOut,
  onNavigate,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSignIn = async () => {
    setError(null);
    setLoading(true);
    try {
      await onGoogleSignIn();
      onNavigate('my-reports');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in was cancelled or failed.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto py-6">
      <div className="candy-card rounded-[28px] p-7 sm:p-8 space-y-6">
        <div className="flex items-center gap-3.5">
          <MineAgainLogo size={38} />
          <div>
            <h1 className="font-display text-2xl font-bold text-[#29243D]">
              {user ? 'Your MineAgain Account' : 'Sign In or Join MineAgain'}
            </h1>
            <p className="text-xs text-[#6E6882]">
              Lost it. Find it. Make it yours again.
            </p>
          </div>
        </div>

        {/* Honest Firebase Connection Info */}
        <div className="p-3.5 rounded-2xl bg-[#FAF7FE] border border-[#DCC5FA]/50 text-xs text-[#6E6882] flex items-center justify-between gap-2">
          <span>Cloud Firestore & Firebase Auth</span>
          <span
            className={`font-bold ${
              firebaseStatus === 'connected'
                ? 'text-[#7C45C8]'
                : firebaseStatus === 'checking'
                ? 'text-[#6E6882]'
                : 'text-[#C23B9B]'
            }`}
          >
            {firebaseStatus === 'connected'
              ? 'Connected'
              : firebaseStatus === 'checking'
              ? 'Checking…'
              : firebaseStatus === 'offline'
              ? 'Offline'
              : 'Not Configured'}
          </span>
        </div>

        {error && (
          <div role="alert" className="p-3.5 rounded-2xl bg-[#FDF4FA] border border-[#F5A9D6] text-xs text-[#B32D87]">
            {error}
          </div>
        )}

        {user ? (
          <div className="space-y-5">
            <div className="flex items-center gap-3.5 p-4 rounded-2xl bg-gradient-to-r from-[#F5A9D6]/20 via-[#DCC5FA]/20 to-[#A9D9F5]/20 border border-[#DCC5FA]/40">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Account'}
                  referrerPolicy="no-referrer"
                  className="w-12 h-12 rounded-full object-cover ring-2 ring-white"
                />
              ) : (
                <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#B77BEA] to-[#EB65C5] text-white flex items-center justify-center font-bold">
                  {(user.displayName || 'M')[0]}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#29243D] truncate">
                  {user.displayName || 'MineAgain Member'}
                </p>
                <p className="text-xs text-[#6E6882] truncate">{user.email}</p>
                <p className="text-xs text-[#7C45C8] font-semibold mt-0.5 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Verified Google Account
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onNavigate('my-reports')}
                className="candy-gradient-btn flex-1 h-11 rounded-full text-sm font-semibold"
              >
                Go to My Reports
              </button>
              <button
                type="button"
                onClick={onSignOut}
                className="h-11 px-5 rounded-full border border-[#F5A9D6] bg-[#FDF4FA] text-sm font-semibold text-[#C23B9B] hover:bg-[#F5A9D6]/30"
              >
                Sign Out
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            <p className="text-sm text-[#6E6882] leading-relaxed">
              Sign in with Google to publish persistent Lost & Found reports, submit sealed Private Ownership Verification answers, and receive recovery status updates.
            </p>

            <button
              type="button"
              disabled={loading || firebaseStatus === 'unconfigured'}
              onClick={handleSignIn}
              className="candy-gradient-btn w-full h-12 rounded-full text-sm font-semibold disabled:opacity-50 flex items-center justify-center gap-3"
            >
              <span className="w-6 h-6 rounded-full bg-white flex items-center justify-center">
                <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#EA4335"
                    d="M12 5c1.6 0 3 .6 4.1 1.6l3.1-3.1C17.3 1.7 14.8 1 12 1 7.4 1 3.5 3.6 1.6 7.4l3.7 2.8C6.2 7.2 8.9 5 12 5z"
                  />
                  <path
                    fill="#4285F4"
                    d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.6l3.7 2.9c2.2-2 3.7-5 3.7-8.7z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.3 14.8c-.2-.8-.4-1.8-.4-2.8s.1-2 .4-2.8L1.6 6.4C.6 8.3 0 10.1 0 12s.6 3.7 1.6 5.6l3.7-2.8z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c3.2 0 6-1.1 8-3l-3.7-2.9c-1.1.7-2.5 1.2-4.3 1.2-3.1 0-5.8-2.1-6.7-5l-3.7 2.8C3.5 20.4 7.4 23 12 23z"
                  />
                </svg>
              </span>
              {loading ? 'Connecting to Google…' : 'Continue with Google'}
            </button>

            <div className="pt-4 border-t border-[#DCC5FA]/40 space-y-2.5 text-xs text-[#6E6882]">
              <p className="flex items-center gap-2">
                <Lock className="w-3.5 h-3.5 text-[#9652D4] shrink-0" />
                Private contact details are isolated and never shown publicly.
              </p>
              <p className="flex items-center gap-2">
                <ShieldCheck className="w-3.5 h-3.5 text-[#9652D4] shrink-0" />
                Verified email accounts prevent spam and fake ownership claims.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
