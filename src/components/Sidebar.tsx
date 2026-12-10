import React from 'react';
import {
  Bot,
  Compass,
  FileSearch,
  FolderHeart,
  LayoutDashboard,
  MapPinOff,
  PackageCheck,
  Settings,
  Sparkles,
  User as UserIcon,
  X,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { NavPage } from '../types/mineagain';
import { Translations } from '../i18n/translations';
import { MineAgainLogo } from './MineAgainLogo';

interface SidebarProps {
  activePage: NavPage;
  onNavigate: (page: NavPage) => void;
  user: User | null;
  isAdmin: boolean;
  t: Translations;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activePage,
  onNavigate,
  user,
  isAdmin,
  t,
  mobileOpen = false,
  onCloseMobile,
}) => {
  const navItems: {
    page: NavPage;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { page: 'home', label: t.nav.home, icon: LayoutDashboard },
    { page: 'report-lost', label: t.nav.reportLost, icon: MapPinOff },
    { page: 'report-found', label: t.nav.reportFound, icon: PackageCheck },
    { page: 'discover', label: t.nav.discover, icon: FileSearch },
    { page: 'my-reports', label: t.nav.myReports, icon: FolderHeart },
    { page: 'memory-clues', label: t.nav.memoryClues, icon: Compass },
    { page: 'assistant', label: t.nav.assistant, icon: Bot },
    { page: 'settings', label: t.nav.settings, icon: Settings },
  ];

  const handleSelect = (page: NavPage) => {
    onNavigate(page);
    onCloseMobile?.();
  };

  const renderSidebarInner = (isMobileDrawer: boolean) => (
    <div
      className={`flex flex-col h-full justify-between overflow-y-auto px-4 py-5 bg-white/95 backdrop-blur-md ${
        isMobileDrawer
          ? 'rounded-[26px] border border-[#DCC5FA]/50 shadow-[0_12px_36px_-14px_rgba(41,36,61,0.16)]'
          : 'border-r border-[#DCC5FA]/55 shadow-[8px_0_30px_-16px_rgba(41,36,61,0.1)]'
      }`}
    >
      <div className="space-y-5">
        {/* Top Brand Logo */}
        <div className="flex items-center justify-between gap-2 px-1">
          <button
            type="button"
            onClick={() => handleSelect('home')}
            className="flex items-center gap-2.5 text-left whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B77BEA] rounded-xl py-1"
            aria-label="MineAgain Dashboard"
          >
            <MineAgainLogo size={32} />
            <span className="font-display text-xl font-bold tracking-tight text-[#29243D]">
              MineAgain
            </span>
          </button>
          {isMobileDrawer && onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation sidebar"
              className="w-9 h-9 rounded-xl flex items-center justify-center text-[#6E6882] hover:bg-[#F5A9D6]/20 hover:text-[#29243D] transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* User Profile Section */}
        <button
          type="button"
          onClick={() => handleSelect('auth')}
          className="w-full flex items-center gap-2.5 p-2.5 rounded-2xl bg-gradient-to-r from-[#F5A9D6]/20 via-[#DCC5FA]/20 to-[#A9D9F5]/20 border border-[#DCC5FA]/45 hover:border-[#B77BEA]/60 transition-all text-left group"
        >
          {user?.photoURL ? (
            <img
              src={user.photoURL}
              alt={user.displayName || 'User profile'}
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-full object-cover ring-2 ring-white shrink-0"
            />
          ) : (
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#B77BEA] to-[#EB65C5] text-white flex items-center justify-center shrink-0">
              <UserIcon className="w-4 h-4" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-[#29243D] truncate group-hover:text-[#9652D4] transition-colors">
              {user ? user.displayName || 'MineAgain Member' : 'Sign In / Join'}
            </p>
            <p className="text-[11px] text-[#6E6882] truncate">
              {user
                ? isAdmin
                  ? 'Verified Admin'
                  : 'Verified Member'
                : 'Save & track reports'}
            </p>
          </div>
        </button>

        {/* Main Navigation Items */}
        <nav aria-label="Dashboard navigation" className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              activePage === item.page ||
              (item.page === 'settings' &&
                (activePage === 'admin' || activePage === 'how-it-works'));
            return (
              <button
                key={item.page}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => handleSelect(item.page)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-full text-sm font-semibold transition-all whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B77BEA] ${
                  isActive
                    ? 'bg-gradient-to-r from-[#B77BEA] to-[#EB65C5] text-white shadow-[0_8px_20px_-6px_rgba(235,101,197,0.55)]'
                    : 'text-[#6E6882] hover:bg-[#DCC5FA]/22 hover:text-[#29243D]'
                }`}
              >
                <Icon
                  className={`w-[18px] h-[18px] shrink-0 ${
                    isActive ? 'text-white' : 'text-[#858095]'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Promotional Recovery Gradient Card */}
      <div className="mt-5 rounded-[20px] p-4 text-white relative overflow-hidden bg-gradient-to-br from-[#B77BEA] via-[#D672D8] to-[#EB65C5] shadow-[0_12px_28px_-10px_rgba(183,123,234,0.6)] shrink-0">
        <div
          className="absolute -top-8 -right-8 w-24 h-24 rounded-full bg-[#A9D9F5]/35 blur-xl pointer-events-none"
          aria-hidden="true"
        />
        <div className="relative space-y-2.5">
          <div className="w-8 h-8 rounded-xl bg-white/20 backdrop-blur-xs flex items-center justify-center">
            <Sparkles className="w-4 h-4 text-white" />
          </div>
          <div className="space-y-1">
            <p className="font-display text-sm font-bold leading-snug">
              Bring your item back faster
            </p>
            <p className="text-[11px] text-white/90 leading-relaxed">
              Use Gemini SmartMatch & Memory Clues to turn faint clues into real reunions.
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleSelect('discover')}
            className="w-full h-9 rounded-full bg-white text-[#29243D] text-xs font-bold hover:bg-[#FDF1F8] transition-colors shadow-xs"
          >
            Launch SmartMatch
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Permanent Fixed 250px Far-Left Sidebar on Desktop & Tablet (768px+) */}
      <aside
        aria-label="Primary sidebar"
        className="hidden md:flex md:flex-col fixed top-0 left-0 bottom-0 z-30 w-[250px] h-screen"
      >
        {renderSidebarInner(false)}
      </aside>

      {/* Mobile Collapsible Sidebar Drawer (< 768px only) */}
      {mobileOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-[#29243D]/35 backdrop-blur-xs flex"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div className="w-[266px] max-w-[85vw] h-full p-3 overflow-y-auto">
            {renderSidebarInner(true)}
          </div>
          <button
            type="button"
            aria-label="Close navigation backdrop"
            onClick={onCloseMobile}
            className="flex-1 cursor-default"
          />
        </div>
      )}
    </>
  );
};
