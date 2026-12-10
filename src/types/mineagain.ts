export type LanguageCode = 'en' | 'te' | 'hi';

export type NavPage =
  | 'home'
  | 'report-lost'
  | 'report-found'
  | 'discover'
  | 'how-it-works'
  | 'my-reports'
  | 'assistant'
  | 'memory-clues'
  | 'settings'
  | 'admin'
  | 'auth';

export type ReportType = 'lost' | 'found';

export type ItemCategory =
  | 'Electronics'
  | 'Wallet & Cards'
  | 'Keys'
  | 'Bags & Luggage'
  | 'Jewelry & Watches'
  | 'Documents & ID'
  | 'Eyewear'
  | 'Clothing'
  | 'Pets'
  | 'Other';

export const ITEM_CATEGORIES: ItemCategory[] = [
  'Electronics',
  'Wallet & Cards',
  'Keys',
  'Bags & Luggage',
  'Jewelry & Watches',
  'Documents & ID',
  'Eyewear',
  'Clothing',
  'Pets',
  'Other',
];

export type ContactMethod = 'in_app' | 'masked_email' | 'masked_phone';

export type ReportStatus =
  | 'open'
  | 'matched'
  | 'verification_pending'
  | 'recovered'
  | 'flagged'
  | 'archived';

export type ModerationStatus = 'clean' | 'under_review' | 'duplicate' | 'removed';

export interface ItemReport {
  id: string;
  type: ReportType;
  itemName: string;
  category: ItemCategory;
  description: string;
  eventDate: string; // YYYY-MM-DD
  location: string;
  color: string;
  identifyingFeatures: string;
  imageUrl: string;
  contactMethod: ContactMethod;
  verificationQuestions: string[];
  status: ReportStatus;
  reporterId: string;
  reporterName: string;
  isPublic: boolean;
  isDemo: boolean;
  duplicateOfId: string;
  flagCount: number;
  moderationStatus: ModerationStatus;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface PrivateContactRecord {
  reporterId: string;
  contactPreference: ContactMethod;
  contactValue: string;
  finderSecretNotes: string;
}

export type ClaimStatus =
  | 'request_sent'
  | 'verification_pending'
  | 'approved'
  | 'recovered'
  | 'rejected';

export interface TimelineEntry {
  step: ClaimStatus;
  label: string;
  timestampIso: string;
  actor: string;
}

export interface RecoveryClaim {
  id: string;
  reportId: string;
  reportTitle: string;
  reportType: ReportType;
  finderId: string;
  claimantId: string;
  claimantName: string;
  status: ClaimStatus;
  verificationReadiness: string;
  handoverNote: string;
  timeline: TimelineEntry[];
  createdAtIso: string;
  updatedAtIso: string;
}

export interface PrivateClaimAnswers {
  claimantId: string;
  question1: string;
  answer1: string;
  question2: string;
  answer2: string;
  question3: string;
  answer3: string;
  additionalProof: string;
}

export interface SmartMatchResult {
  candidateId: string;
  matchPercentage: number;
  confidenceLabel: 'Strong Similarity' | 'Possible Match' | 'Worth Reviewing';
  reasons: string[];
  explanation: string;
  visualComparisonNote: string;
  cautionNote: string;
  suggestedVerificationQuestions: string[];
}

export interface MemoryClueLocation {
  place: string;
  likelihood: string;
  why: string;
  actionToTake: string;
}

export interface MemoryCluesResult {
  summary: string;
  probableLocations: MemoryClueLocation[];
  retracingSteps: string[];
  suggestedReportLocation: string;
  suggestedReportNotes: string;
}

export interface AppNotification {
  id: string;
  recipientId: string;
  senderId: string;
  type: 'match' | 'claim_update' | 'moderation' | 'system';
  title: string;
  message: string;
  relatedReportId: string;
  relatedClaimId: string;
  read: boolean;
  createdAtIso: string;
}

export interface ModerationFlag {
  id: string;
  reportId: string;
  reportTitle: string;
  reporterId: string;
  reason: 'duplicate' | 'suspicious' | 'spam' | 'personal_info_exposed';
  details: string;
  status: 'open' | 'resolved' | 'dismissed';
  createdAtIso: string;
  updatedAtIso: string;
}

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestampIso: string;
  isFallback?: boolean;
  model?: string;
}

export interface PrefillLostDraft {
  itemName?: string;
  location?: string;
  description?: string;
}
