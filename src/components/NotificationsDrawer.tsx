import React from 'react';
import { Bell, Check, X } from 'lucide-react';
import { AppNotification, NavPage } from '../types/mineagain';

interface NotificationsDrawerProps {
  open: boolean;
  notifications: AppNotification[];
  onClose: () => void;
  onMarkRead: (id: string) => void;
  onNavigate: (page: NavPage) => void;
}

export const NotificationsDrawer: React.FC<NotificationsDrawerProps> = ({
  open,
  notifications,
  onClose,
  onMarkRead,
  onNavigate,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#29243D]/35 backdrop-blur-xs flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Notifications"
    >
      <div className="w-full max-w-md bg-white/95 backdrop-blur-md h-full border-l border-[#DCC5FA]/60 flex flex-col shadow-2xl">
        <div className="px-6 py-4 border-b border-[#DCC5FA]/40 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#F5A9D6]/35 flex items-center justify-center">
              <Bell className="w-4 h-4 text-[#29243D]" />
            </div>
            <h2 className="font-display text-base font-bold text-[#29243D]">
              Notifications
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close notifications"
            className="w-8 h-8 rounded-full bg-[#FAF7FE] flex items-center justify-center hover:bg-[#F5A9D6]/30 text-[#29243D]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {notifications.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <p className="text-sm font-bold text-[#29243D]">All caught up</p>
              <p className="text-xs text-[#6E6882] max-w-xs mx-auto">
                Recovery requests, approval updates, and SmartMatch alerts appear here when you sign in.
              </p>
            </div>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                className={`p-4 rounded-2xl border transition-colors ${
                  n.read
                    ? 'bg-white border-[#DCC5FA]/40'
                    : 'bg-[#FDF4FA] border-[#F5A9D6]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-bold text-[#29243D]">{n.title}</p>
                  {!n.read && (
                    <button
                      type="button"
                      onClick={() => onMarkRead(n.id)}
                      aria-label="Mark notification as read"
                      className="text-xs font-semibold text-[#9652D4] hover:underline inline-flex items-center gap-1 shrink-0"
                    >
                      <Check className="w-3 h-3" />
                      Read
                    </button>
                  )}
                </div>
                <p className="text-xs text-[#6E6882] mt-1 leading-relaxed">{n.message}</p>
                <div className="mt-2.5 flex items-center justify-between">
                  <span className="font-mono text-[11px] text-[#6E6882] tabular-nums">
                    {new Date(n.createdAtIso).toLocaleDateString()}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (!n.read) onMarkRead(n.id);
                      onClose();
                      onNavigate(n.type === 'claim_update' ? 'my-reports' : 'discover');
                    }}
                    className="text-xs font-bold text-[#9652D4] hover:text-[#EB65C5]"
                  >
                    Open →
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
