import React from 'react';
import {
  Bell,
  BookOpen,
  Globe,
  LogOut,
  ShieldAlert,
  User as UserIcon,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { FirebaseConnectionState } from '../firebase';
import { LanguageCode, NavPage } from '../types/mineagain';

interface SettingsPageProps {
  user: User | null;
  isAdmin: boolean;
  language: LanguageCode;
  firebaseStatus: FirebaseConnectionState;
  aiAvailable: boolean;
  onLanguageChange: (lang: LanguageCode) => void;
  onNavigate: (page: NavPage) => void;
  onOpenNotifications: () => void;
  onSignOut: () => Promise<void>;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  user,
  isAdmin,
  language,
  firebaseStatus,
  aiAvailable,
  onLanguageChange,
  onNavigate,
  onOpenNotifications,
  onSignOut,
}) => {
  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold text-[#9652D4]">
          Preferences & Account Controls
        </p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#29243D] tracking-tight mt-0.5">
          Settings
        </h1>
        <p className="text-sm text-[#6E6882] mt-1">
          Manage your interface language, account session, privacy guides, and moderation tools.
        </p>
      </div>

      {/* Language Preferences */}
      <section className="candy-card rounded-[26px] p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[#DCC5FA]/45 flex items-center justify-center text-[#29243D]">
            <Globe className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold text-[#29243D]">
              Multilingual Interface
            </h2>
            <p className="text-xs text-[#6E6882]">
              Switches menus, forms, Memory Clues, and AI Assistant responses immediately.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {(
            [
              { code: 'en', title: 'English', native: 'Default interface' },
              { code: 'te', title: 'తెలుగు', native: 'Telugu interface' },
              { code: 'hi', title: 'हिन्दी', native: 'Hindi interface' },
            ] as const
          ).map((item) => {
            const active = language === item.code;
            return (
              <button
                key={item.code}
                type="button"
                onClick={() => onLanguageChange(item.code)}
                className={`p-4 rounded-2xl border text-left transition-all ${
                  active
                    ? 'bg-gradient-to-r from-[#B77BEA] to-[#EB65C5] text-white border-transparent shadow-md shadow-[#B77BEA]/25'
                    : 'bg-[#FAF7FE] border-[#DCC5FA]/50 text-[#29243D] hover:border-[#B77BEA]'
                }`}
              >
                <p className="font-display text-sm font-bold">{item.title}</p>
                <p className={`text-xs mt-0.5 ${active ? 'text-white/90' : 'text-[#6E6882]'}`}>
                  {item.native}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Account & Platform Connection */}
      <section className="candy-card rounded-[26px] p-6 space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#F5A9D6]/40 flex items-center justify-center text-[#29243D]">
              <UserIcon className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-[#29243D]">
                Account & Database Status
              </h2>
              <p className="text-xs text-[#6E6882]">
                {user ? `Signed in as ${user.email}` : 'Not signed in yet'}
              </p>
            </div>
          </div>

          {user ? (
            <button
              type="button"
              onClick={onSignOut}
              className="h-10 px-4 rounded-full border border-[#F5A9D6] bg-[#FDF4FA] text-xs font-semibold text-[#C23B9B] hover:bg-[#F5A9D6]/30 inline-flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('auth')}
              className="candy-gradient-btn h-10 px-5 rounded-full text-xs font-semibold"
            >
              Sign In with Google
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div className="p-4 rounded-2xl bg-[#FAF7FE] border border-[#DCC5FA]/40 flex items-center justify-between text-xs">
            <span className="text-[#6E6882]">Cloud Firestore & Auth</span>
            <span className="font-bold text-[#29243D] capitalize">{firebaseStatus}</span>
          </div>
          <div className="p-4 rounded-2xl bg-[#EFF8FE] border border-[#A9D9F5]/45 flex items-center justify-between text-xs">
            <span className="text-[#6E6882]">Gemini Server AI</span>
            <span className="font-bold text-[#29243D]">
              {aiAvailable ? 'Connected' : 'Demo Mode Available'}
            </span>
          </div>
        </div>
      </section>

      {/* Helpful Tools & Moderation Links */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('how-it-works')}
          className="candy-card rounded-[24px] p-5 text-left space-y-2 hover:-translate-y-0.5 hover:border-[#B77BEA]/60 transition-all"
        >
          <div className="w-10 h-10 rounded-xl bg-[#A9D9F5]/45 flex items-center justify-center text-[#29243D]">
            <BookOpen className="w-5 h-5" />
          </div>
          <h3 className="font-display text-sm font-bold text-[#29243D]">
            How It Works
          </h3>
          <p className="text-xs text-[#6E6882] leading-relaxed">
            Learn how private verification and contact isolation work.
          </p>
        </button>

        <button
          type="button"
          onClick={onOpenNotifications}
          className="candy-card rounded-[24px] p-5 text-left space-y-2 hover:-translate-y-0.5 hover:border-[#B77BEA]/60 transition-all"
        >
          <div className="w-10 h-10 rounded-xl bg-[#DCC5FA]/45 flex items-center justify-center text-[#29243D]">
            <Bell className="w-5 h-5" />
          </div>
          <h3 className="font-display text-sm font-bold text-[#29243D]">
            Notifications Center
          </h3>
          <p className="text-xs text-[#6E6882] leading-relaxed">
            Review all recovery updates and match alerts.
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('admin')}
          className="candy-card rounded-[24px] p-5 text-left space-y-2 hover:-translate-y-0.5 hover:border-[#EB65C5]/60 transition-all"
        >
          <div className="w-10 h-10 rounded-xl bg-[#F5A9D6]/40 flex items-center justify-center text-[#29243D]">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <h3 className="font-display text-sm font-bold text-[#29243D]">
            Admin Moderation {isAdmin ? '(Admin)' : ''}
          </h3>
          <p className="text-xs text-[#6E6882] leading-relaxed">
            Audit duplicate listings, community flags, and claims.
          </p>
        </button>
      </section>
    </div>
  );
};
