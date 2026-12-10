import React from 'react';
import { ArrowRight, CheckCircle2, Compass, EyeOff, Lock, Sparkles } from 'lucide-react';
import { NavPage } from '../types/mineagain';

interface HowItWorksPageProps {
  onNavigate: (page: NavPage) => void;
}

export const HowItWorksPage: React.FC<HowItWorksPageProps> = ({ onNavigate }) => {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <p className="text-xs font-semibold text-[#9652D4]">
          How MineAgain Protects Ownership & Privacy
        </p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#29243D] tracking-tight">
          Built like a detective desk, designed for everyday calm.
        </h1>
        <p className="text-sm text-[#6E6882] leading-relaxed max-w-2xl">
          MineAgain separates public discovery cues from private ownership proof so phone numbers stay hidden and rightful owners recover belongings safely.
        </p>
      </div>

      <div className="space-y-4">
        {[
          {
            stage: 'STAGE 01',
            tint: 'bg-[#FDF4FA] border-[#F5A9D6]/45',
            accent: 'text-[#C23B9B]',
            title: 'Structured Reporting with Contact Isolation',
            body: 'Lost and Found reports capture item name, category, colour, visible identifying features, approximate location, date, and an optional photograph. Private contact details and finder reference notes live in a restricted Firestore subcollection (privateContact) and are never shown publicly. Duplicate detection alerts you before posting redundant entries.',
          },
          {
            stage: 'STAGE 02',
            tint: 'bg-[#F4F0FD] border-[#DCC5FA]/50',
            accent: 'text-[#7C45C8]',
            title: 'Gemini SmartMatch Multimodal Analysis',
            body: 'Server-side Gemini AI compares opposite-type reports across item names, categories, uploaded photographs, colours, descriptions, dates, and approximate locations. Every match shows a percentage, transparent reasons, and a clear reminder: similarity never confirms ownership.',
          },
          {
            stage: 'STAGE 03',
            tint: 'bg-[#EFF8FE] border-[#A9D9F5]/50',
            accent: 'text-[#2E73A6]',
            title: 'Memory Clues Retracing',
            body: 'Answer four structured recall questions—where you last saw the item, stops visited afterwards, transit details, and what you were doing—to generate ranked location clues and prefill a Lost report in one click.',
          },
          {
            stage: 'STAGE 04',
            tint: 'bg-[#FAF7FE] border-[#DCC5FA]/50',
            accent: 'text-[#9652D4]',
            title: 'Blind Private Ownership Verification',
            body: 'When an owner submits a recovery request, their private identifying answers are written to a locked privateAnswers subcollection enforced by Firestore rules so the finder can never read them. Track every stage transparently: Request Sent → Verification Pending → Approved → Recovered.',
          },
        ].map((item) => (
          <div key={item.stage} className="candy-card rounded-[24px] p-6 space-y-2">
            <p className={`font-mono text-xs font-bold ${item.accent}`}>{item.stage}</p>
            <h2 className="font-display text-lg font-bold text-[#29243D]">{item.title}</h2>
            <p className="text-sm text-[#6E6882] leading-relaxed">{item.body}</p>
          </div>
        ))}
      </div>

      {/* Privacy & Safety Commitments */}
      <div className="rounded-[26px] p-6 sm:p-7 text-white bg-gradient-to-br from-[#B77BEA] via-[#D26FD8] to-[#EB65C5] grid grid-cols-1 sm:grid-cols-3 gap-5 shadow-[0_14px_32px_-12px_rgba(183,123,234,0.55)]">
        <div className="space-y-1.5">
          <EyeOff className="w-5 h-5 text-white" />
          <h3 className="font-display text-sm font-bold">Zero Public Contact Info</h3>
          <p className="text-xs text-white/90 leading-relaxed">
            Phone numbers and emails are never printed on cards, search results, or match pages.
          </p>
        </div>
        <div className="space-y-1.5">
          <Lock className="w-5 h-5 text-white" />
          <h3 className="font-display text-sm font-bold">Sealed Verification Answers</h3>
          <p className="text-xs text-white/90 leading-relaxed">
            Firestore rules ensure private ownership answers stay hidden from finders.
          </p>
        </div>
        <div className="space-y-1.5">
          <CheckCircle2 className="w-5 h-5 text-white" />
          <h3 className="font-display text-sm font-bold">Safe Public Handovers</h3>
          <p className="text-xs text-white/90 leading-relaxed">
            Once approved, arrange pickup at staffed transit desks, libraries, or well-lit cafes.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => onNavigate('report-lost')}
          className="candy-gradient-btn h-11 px-6 rounded-full text-sm font-semibold inline-flex items-center gap-2"
        >
          Report a Lost Item
          <ArrowRight className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => onNavigate('memory-clues')}
          className="h-11 px-5 rounded-full bg-white border border-[#DCC5FA] text-[#29243D] text-sm font-semibold hover:bg-[#FAF7FE] inline-flex items-center gap-2"
        >
          <Compass className="w-4 h-4 text-[#9652D4]" />
          Open Memory Clues
        </button>
        <button
          type="button"
          onClick={() => onNavigate('discover')}
          className="h-11 px-5 rounded-full bg-white border border-[#DCC5FA] text-[#29243D] text-sm font-semibold hover:bg-[#FAF7FE] inline-flex items-center gap-2"
        >
          <Sparkles className="w-4 h-4 text-[#EB65C5]" />
          Try AI SmartMatch
        </button>
      </div>
    </div>
  );
};
