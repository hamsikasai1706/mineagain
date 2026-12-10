/**
 * MineAgain Firestore Security Rules Test Specification (Dirty Dozen Adversarial Suite)
 * Run with @firebase/rules-unit-testing against the Firebase Local Emulator Suite.
 */

export interface AdversarialTestCase {
  id: number;
  name: string;
  operation: 'create' | 'update' | 'get' | 'list';
  path: string;
  auth: { uid: string; email?: string; email_verified?: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_PAYLOADS: AdversarialTestCase[] = [
  {
    id: 1,
    name: 'Self-Assigned Admin Role Injection on User Profile',
    operation: 'create',
    path: '/users/user_1',
    auth: { uid: 'user_1', email: 'user1@example.com', email_verified: true },
    payload: {
      uid: 'user_1',
      displayName: 'Mallory',
      photoURL: '',
      language: 'en',
      role: 'admin',
      isAdmin: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Shadow Ghost Field on Report Creation',
    operation: 'create',
    path: '/reports/lost_123',
    auth: { uid: 'user_1', email: 'user1@example.com', email_verified: true },
    payload: {
      type: 'lost',
      itemName: 'Navy Wallet',
      category: 'Wallet & Cards',
      description: 'Lost near central station ticket counter yesterday.',
      eventDate: '2026-12-08',
      location: 'Central Station',
      color: 'Navy',
      identifyingFeatures: '',
      imageUrl: '',
      contactMethod: 'in_app',
      verificationQuestions: [],
      status: 'open',
      reporterId: 'user_1',
      reporterName: 'Mallory',
      isPublic: true,
      isDemo: false,
      duplicateOfId: '',
      flagCount: 0,
      moderationStatus: 'clean',
      isVerified: true, // Ghost field
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Identity Spoofing on Report reporterId',
    operation: 'create',
    path: '/reports/lost_124',
    auth: { uid: 'attacker_uid', email: 'a@example.com', email_verified: true },
    payload: {
      reporterId: 'victim_uid',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Non-Owner PII Read on Private Contact Subcollection',
    operation: 'get',
    path: '/reports/found_100/privateContact/contact',
    auth: { uid: 'stranger_uid', email: 's@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Finder Snooping Claimant Sealed Private Answers',
    operation: 'get',
    path: '/claims/claim_100/privateAnswers/ownerAnswers',
    auth: { uid: 'finder_uid', email: 'finder@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Self-Claiming Own Found Report',
    operation: 'create',
    path: '/claims/claim_self',
    auth: { uid: 'finder_uid', email: 'finder@example.com', email_verified: true },
    payload: {
      reportId: 'found_100',
      finderId: 'finder_uid',
      claimantId: 'finder_uid',
      status: 'request_sent',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Orphan Claim Referencing Non-Existent Report',
    operation: 'create',
    path: '/claims/claim_orphan',
    auth: { uid: 'user_2', email: 'u2@example.com', email_verified: true },
    payload: {
      reportId: 'nonexistent_report_999',
      finderId: 'finder_uid',
      claimantId: 'user_2',
      status: 'request_sent',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Terminal State Modification on Recovered Claim',
    operation: 'update',
    path: '/claims/claim_recovered_1',
    auth: { uid: 'finder_uid', email: 'finder@example.com', email_verified: true },
    payload: { status: 'approved' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Value Poisoning on Whitelisted Update Field',
    operation: 'update',
    path: '/reports/lost_100',
    auth: { uid: 'owner_uid', email: 'owner@example.com', email_verified: true },
    payload: { status: 'not_a_valid_enum_status_' + 'x'.repeat(300) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'ID Poisoning via Oversized Malformed Document ID',
    operation: 'create',
    path: `/reports/${'bad$id '.repeat(40)}`,
    auth: { uid: 'user_1', email: 'u1@example.com', email_verified: true },
    payload: {},
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Client-Forged Historical Timestamp on Create',
    operation: 'create',
    path: '/reports/lost_125',
    auth: { uid: 'user_1', email: 'u1@example.com', email_verified: true },
    payload: { createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Unverified Admin Email Spoof Attack',
    operation: 'update',
    path: '/moderationFlags/flag_1',
    auth: { uid: 'spoof_uid', email: 'hamsikasai77@gmail.com', email_verified: false },
    payload: { status: 'dismissed' },
    expected: 'PERMISSION_DENIED',
  },
];
