import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  limit,
  serverTimestamp,
  writeBatch,
  Timestamp,
} from 'firebase/firestore';
import { db, auth, OperationType, handleFirestoreError, isUserAdmin } from '../firebase';
import {
  AppNotification,
  ClaimStatus,
  ContactMethod,
  ItemCategory,
  ItemReport,
  LanguageCode,
  ModerationFlag,
  ModerationStatus,
  PrivateClaimAnswers,
  RecoveryClaim,
  ReportStatus,
  ReportType,
  TimelineEntry,
} from '../types/mineagain';

function tsToIso(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string') return value;
  return new Date().toISOString();
}

function makeDocId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : Math.random().toString(36).slice(2, 14);
  return `${prefix}_${Date.now()}_${rand}`;
}

function clip(val: string, max: number): string {
  return (val || '').trim().slice(0, max);
}

export async function syncUserProfile(language: LanguageCode): Promise<void> {
  if (!db || !auth?.currentUser) return;
  const user = auth.currentUser;
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        displayName: clip(user.displayName || 'MineAgain Member', 80),
        photoURL: clip(user.photoURL || '', 500),
        language,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        displayName: clip(user.displayName || 'MineAgain Member', 80),
        language,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchPublicReports(): Promise<ItemReport[]> {
  if (!db) return [];
  const path = 'reports';
  try {
    const q = query(collection(db, path), where('isPublic', '==', true), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapReportDoc(d.id, d.data()))
      .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchUserReports(uid: string): Promise<ItemReport[]> {
  if (!db || !uid) return [];
  const path = 'reports';
  try {
    const q = query(collection(db, path), where('reporterId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapReportDoc(d.id, d.data()))
      .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllReportsForAdmin(): Promise<ItemReport[]> {
  if (!db || !auth?.currentUser) return [];
  if (!isUserAdmin(auth.currentUser.email, auth.currentUser.emailVerified)) return [];
  const path = 'reports';
  try {
    const q = query(collection(db, path), limit(80));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapReportDoc(d.id, d.data()))
      .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

function mapReportDoc(id: string, data: Record<string, unknown>): ItemReport {
  return {
    id,
    type: data.type === 'found' ? 'found' : 'lost',
    itemName: String(data.itemName || ''),
    category: (data.category as ItemCategory) || 'Other',
    description: String(data.description || ''),
    eventDate: String(data.eventDate || ''),
    location: String(data.location || ''),
    color: String(data.color || ''),
    identifyingFeatures: String(data.identifyingFeatures || ''),
    imageUrl: String(data.imageUrl || ''),
    contactMethod: (data.contactMethod as ContactMethod) || 'in_app',
    verificationQuestions: Array.isArray(data.verificationQuestions)
      ? data.verificationQuestions.map(String).slice(0, 3)
      : [],
    status: (data.status as ReportStatus) || 'open',
    reporterId: String(data.reporterId || ''),
    reporterName: String(data.reporterName || 'Community Member'),
    isPublic: Boolean(data.isPublic),
    isDemo: Boolean(data.isDemo),
    duplicateOfId: String(data.duplicateOfId || ''),
    flagCount: Number(data.flagCount || 0),
    moderationStatus: (data.moderationStatus as ModerationStatus) || 'clean',
    createdAtIso: tsToIso(data.createdAt),
    updatedAtIso: tsToIso(data.updatedAt),
  };
}

export interface CreateReportPayload {
  type: ReportType;
  itemName: string;
  category: ItemCategory;
  description: string;
  eventDate: string;
  location: string;
  color: string;
  identifyingFeatures: string;
  imageUrl: string;
  contactMethod: ContactMethod;
  contactValue: string;
  finderSecretNotes: string;
  verificationQuestions: string[];
  duplicateOfId?: string;
}

export async function createItemReport(payload: CreateReportPayload): Promise<ItemReport> {
  if (!db || !auth?.currentUser) {
    throw new Error('Please sign in with Google to submit a persistent report.');
  }
  const user = auth.currentUser;
  const reportId = makeDocId(payload.type);
  const reportPath = `reports/${reportId}`;
  const privatePath = `reports/${reportId}/privateContact/contact`;

  const cleanQuestions = payload.verificationQuestions
    .map((q) => clip(q, 200))
    .filter(Boolean)
    .slice(0, 3);

  const reportDocData = {
    type: payload.type,
    itemName: clip(payload.itemName, 120),
    category: payload.category,
    description: clip(payload.description, 1500),
    eventDate: clip(payload.eventDate, 20),
    location: clip(payload.location, 180),
    color: clip(payload.color, 80),
    identifyingFeatures: clip(payload.identifyingFeatures, 600),
    imageUrl: clip(payload.imageUrl, 1000),
    contactMethod: payload.contactMethod,
    verificationQuestions: cleanQuestions,
    status: 'open' as ReportStatus,
    reporterId: user.uid,
    reporterName: clip(user.displayName || 'MineAgain Member', 80),
    isPublic: true,
    isDemo: false,
    duplicateOfId: clip(payload.duplicateOfId || '', 128),
    flagCount: 0,
    moderationStatus: (payload.duplicateOfId ? 'duplicate' : 'clean') as ModerationStatus,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    // Write public report first so subcollection Master Gate sees existing parent report
    await setDoc(doc(db, 'reports', reportId), reportDocData);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, reportPath);
  }

  try {
    // Store private contact info & finder secret notes strictly isolated in privateContact subcollection
    await setDoc(doc(db, 'reports', reportId, 'privateContact', 'contact'), {
      reporterId: user.uid,
      contactPreference: payload.contactMethod,
      contactValue: clip(payload.contactValue, 160),
      finderSecretNotes: clip(payload.finderSecretNotes, 800),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, privatePath);
  }

  const nowIso = new Date().toISOString();
  return {
    id: reportId,
    ...reportDocData,
    createdAtIso: nowIso,
    updatedAtIso: nowIso,
  };
}

export interface UpdateReportPayload {
  itemName?: string;
  category?: ItemCategory;
  description?: string;
  eventDate?: string;
  location?: string;
  color?: string;
  identifyingFeatures?: string;
  imageUrl?: string;
  status?: ReportStatus;
}

export async function updateItemReport(
  reportId: string,
  updates: UpdateReportPayload
): Promise<void> {
  if (!db || !auth?.currentUser) {
    throw new Error('Please sign in to edit your report.');
  }
  const path = `reports/${reportId}`;
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (updates.itemName !== undefined) payload.itemName = clip(updates.itemName, 120);
  if (updates.category !== undefined) payload.category = updates.category;
  if (updates.description !== undefined) payload.description = clip(updates.description, 1500);
  if (updates.eventDate !== undefined) payload.eventDate = clip(updates.eventDate, 20);
  if (updates.location !== undefined) payload.location = clip(updates.location, 180);
  if (updates.color !== undefined) payload.color = clip(updates.color, 80);
  if (updates.identifyingFeatures !== undefined) {
    payload.identifyingFeatures = clip(updates.identifyingFeatures, 600);
  }
  if (updates.imageUrl !== undefined) payload.imageUrl = clip(updates.imageUrl, 1000);
  if (updates.status !== undefined) payload.status = updates.status;

  try {
    await updateDoc(doc(db, 'reports', reportId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateReportStatus(
  reportId: string,
  status: ReportStatus
): Promise<void> {
  if (!db || !auth?.currentUser) return;
  const path = `reports/${reportId}`;
  try {
    await updateDoc(doc(db, 'reports', reportId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteItemReport(reportId: string): Promise<void> {
  if (!db || !auth?.currentUser) return;
  const path = `reports/${reportId}`;
  try {
    // Clean up isolated privateContact subdoc first if it exists
    try {
      await deleteDoc(doc(db, 'reports', reportId, 'privateContact', 'contact'));
    } catch {
      // Non-fatal if subdoc does not exist
    }
    await deleteDoc(doc(db, 'reports', reportId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createRecoveryClaim(params: {
  report: ItemReport;
  answers: {
    question1: string;
    answer1: string;
    question2: string;
    answer2: string;
    question3: string;
    answer3: string;
    additionalProof: string;
  };
  verificationReadiness: string;
}): Promise<RecoveryClaim> {
  if (!db || !auth?.currentUser) {
    throw new Error('Please sign in to submit a private ownership verification request.');
  }
  const user = auth.currentUser;
  const claimId = makeDocId('claim');
  const nowIso = new Date().toISOString();

  const initialTimeline: TimelineEntry[] = [
    {
      step: 'request_sent',
      label: 'Recovery request sent with sealed private ownership answers',
      timestampIso: nowIso,
      actor: clip(user.displayName || 'Owner', 60),
    },
  ];

  const claimDocData = {
    reportId: params.report.id,
    reportTitle: clip(params.report.itemName, 120),
    reportType: params.report.type,
    finderId: params.report.reporterId,
    claimantId: user.uid,
    claimantName: clip(user.displayName || 'Claimant', 80),
    status: 'request_sent' as ClaimStatus,
    verificationReadiness: clip(params.verificationReadiness, 400),
    handoverNote: '',
    timeline: initialTimeline,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'claims', claimId), claimDocData);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `claims/${claimId}`);
  }

  // Strictly isolated private answers subcollection — finder has ZERO read permission
  try {
    await setDoc(doc(db, 'claims', claimId, 'privateAnswers', 'ownerAnswers'), {
      claimantId: user.uid,
      question1: clip(params.answers.question1, 200),
      answer1: clip(params.answers.answer1, 400),
      question2: clip(params.answers.question2, 200),
      answer2: clip(params.answers.answer2, 400),
      question3: clip(params.answers.question3, 200),
      answer3: clip(params.answers.answer3, 400),
      additionalProof: clip(params.answers.additionalProof, 600),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `claims/${claimId}/privateAnswers/ownerAnswers`);
  }

  // Notify finder about new recovery request (without revealing private answers!)
  if (params.report.reporterId && params.report.reporterId !== user.uid) {
    try {
      await createNotification({
        recipientId: params.report.reporterId,
        type: 'claim_update',
        title: `New Recovery Request: ${clip(params.report.itemName, 70)}`,
        message:
          'A potential owner submitted sealed private verification answers. Open My Reports to review status.',
        relatedReportId: params.report.id,
        relatedClaimId: claimId,
      });
    } catch {
      // Non-fatal notification failure
    }
  }

  return {
    id: claimId,
    ...claimDocData,
    createdAtIso: nowIso,
    updatedAtIso: nowIso,
  };
}

export async function fetchUserClaims(uid: string): Promise<RecoveryClaim[]> {
  if (!db || !uid) return [];
  try {
    const claimantQ = query(collection(db, 'claims'), where('claimantId', '==', uid), limit(30));
    const finderQ = query(collection(db, 'claims'), where('finderId', '==', uid), limit(30));
    const [claimantSnap, finderSnap] = await Promise.all([getDocs(claimantQ), getDocs(finderQ)]);
    const map = new Map<string, RecoveryClaim>();
    for (const d of [...claimantSnap.docs, ...finderSnap.docs]) {
      map.set(d.id, mapClaimDoc(d.id, d.data()));
    }
    return Array.from(map.values()).sort((a, b) => b.updatedAtIso.localeCompare(a.updatedAtIso));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'claims');
  }
}

export async function fetchAllClaimsForAdmin(): Promise<RecoveryClaim[]> {
  if (!db || !auth?.currentUser) return [];
  if (!isUserAdmin(auth.currentUser.email, auth.currentUser.emailVerified)) return [];
  try {
    const snap = await getDocs(query(collection(db, 'claims'), limit(50)));
    return snap.docs
      .map((d) => mapClaimDoc(d.id, d.data()))
      .sort((a, b) => b.updatedAtIso.localeCompare(a.updatedAtIso));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'claims');
  }
}

export async function fetchPrivateClaimAnswers(claimId: string): Promise<PrivateClaimAnswers | null> {
  if (!db || !auth?.currentUser) return null;
  const path = `claims/${claimId}/privateAnswers/ownerAnswers`;
  try {
    const snap = await getDoc(doc(db, 'claims', claimId, 'privateAnswers', 'ownerAnswers'));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      claimantId: String(d.claimantId || ''),
      question1: String(d.question1 || ''),
      answer1: String(d.answer1 || ''),
      question2: String(d.question2 || ''),
      answer2: String(d.answer2 || ''),
      question3: String(d.question3 || ''),
      answer3: String(d.answer3 || ''),
      additionalProof: String(d.additionalProof || ''),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

function mapClaimDoc(id: string, data: Record<string, unknown>): RecoveryClaim {
  return {
    id,
    reportId: String(data.reportId || ''),
    reportTitle: String(data.reportTitle || ''),
    reportType: data.reportType === 'found' ? 'found' : 'lost',
    finderId: String(data.finderId || ''),
    claimantId: String(data.claimantId || ''),
    claimantName: String(data.claimantName || 'Claimant'),
    status: (data.status as ClaimStatus) || 'request_sent',
    verificationReadiness: String(data.verificationReadiness || ''),
    handoverNote: String(data.handoverNote || ''),
    timeline: Array.isArray(data.timeline) ? (data.timeline as TimelineEntry[]).slice(0, 10) : [],
    createdAtIso: tsToIso(data.createdAt),
    updatedAtIso: tsToIso(data.updatedAt),
  };
}

export async function advanceClaimStatus(params: {
  claim: RecoveryClaim;
  nextStatus: ClaimStatus;
  label: string;
  handoverNote?: string;
}): Promise<void> {
  if (!db || !auth?.currentUser) return;
  const user = auth.currentUser;
  const path = `claims/${params.claim.id}`;
  const nowIso = new Date().toISOString();
  const nextTimeline: TimelineEntry[] = [
    ...params.claim.timeline.slice(-9),
    {
      step: params.nextStatus,
      label: clip(params.label, 140),
      timestampIso: nowIso,
      actor: clip(user.displayName || 'Member', 60),
    },
  ];

  try {
    await updateDoc(doc(db, 'claims', params.claim.id), {
      status: params.nextStatus,
      handoverNote: clip(
        params.handoverNote !== undefined ? params.handoverNote : params.claim.handoverNote,
        300
      ),
      timeline: nextTimeline,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  // Notify the other party
  const recipientId =
    user.uid === params.claim.finderId ? params.claim.claimantId : params.claim.finderId;
  if (recipientId && recipientId !== user.uid) {
    try {
      await createNotification({
        recipientId,
        type: 'claim_update',
        title: `Recovery Updated: ${clip(params.claim.reportTitle, 70)}`,
        message: params.label,
        relatedReportId: params.claim.reportId,
        relatedClaimId: params.claim.id,
      });
    } catch {
      // Non-fatal
    }
  }
}

export async function createNotification(params: {
  recipientId: string;
  type: 'match' | 'claim_update' | 'moderation' | 'system';
  title: string;
  message: string;
  relatedReportId?: string;
  relatedClaimId?: string;
}): Promise<void> {
  if (!db || !auth?.currentUser) return;
  const notifId = makeDocId('notif');
  const path = `notifications/${notifId}`;
  try {
    await setDoc(doc(db, 'notifications', notifId), {
      recipientId: params.recipientId,
      senderId: auth.currentUser.uid,
      type: params.type,
      title: clip(params.title, 120),
      message: clip(params.message, 500),
      relatedReportId: clip(params.relatedReportId || '', 128),
      relatedClaimId: clip(params.relatedClaimId || '', 128),
      read: false,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchUserNotifications(uid: string): Promise<AppNotification[]> {
  if (!db || !uid) return [];
  const path = 'notifications';
  try {
    const q = query(collection(db, path), where('recipientId', '==', uid), limit(35));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          recipientId: String(data.recipientId || ''),
          senderId: String(data.senderId || ''),
          type: (data.type as AppNotification['type']) || 'system',
          title: String(data.title || ''),
          message: String(data.message || ''),
          relatedReportId: String(data.relatedReportId || ''),
          relatedClaimId: String(data.relatedClaimId || ''),
          read: Boolean(data.read),
          createdAtIso: tsToIso(data.createdAt),
        };
      })
      .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  if (!db || !auth?.currentUser) return;
  const path = `notifications/${notificationId}`;
  try {
    await updateDoc(doc(db, 'notifications', notificationId), { read: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function flagReportForModeration(params: {
  reportId: string;
  reportTitle: string;
  reason: ModerationFlag['reason'];
  details: string;
}): Promise<void> {
  if (!db || !auth?.currentUser) {
    throw new Error('Please sign in to report a suspicious or duplicate listing.');
  }
  const flagId = makeDocId('flag');
  const path = `moderationFlags/${flagId}`;
  try {
    await setDoc(doc(db, 'moderationFlags', flagId), {
      reportId: params.reportId,
      reportTitle: clip(params.reportTitle, 120),
      reporterId: auth.currentUser.uid,
      reason: params.reason,
      details: clip(params.details, 600),
      status: 'open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchModerationFlags(): Promise<ModerationFlag[]> {
  if (!db || !auth?.currentUser) return [];
  const isAdmin = isUserAdmin(auth.currentUser.email, auth.currentUser.emailVerified);
  const path = 'moderationFlags';
  try {
    const q = isAdmin
      ? query(collection(db, path), limit(50))
      : query(collection(db, path), where('reporterId', '==', auth.currentUser.uid), limit(20));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          reportId: String(data.reportId || ''),
          reportTitle: String(data.reportTitle || ''),
          reporterId: String(data.reporterId || ''),
          reason: (data.reason as ModerationFlag['reason']) || 'suspicious',
          details: String(data.details || ''),
          status: (data.status as ModerationFlag['status']) || 'open',
          createdAtIso: tsToIso(data.createdAt),
          updatedAtIso: tsToIso(data.updatedAt),
        };
      })
      .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function moderateReportAndFlag(params: {
  flagId?: string;
  reportId: string;
  moderationStatus: ModerationStatus;
  isPublic: boolean;
  flagResolution?: 'resolved' | 'dismissed';
}): Promise<void> {
  if (!db || !auth?.currentUser) return;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'reports', params.reportId), {
      moderationStatus: params.moderationStatus,
      isPublic: params.isPublic,
      status: params.moderationStatus === 'removed' ? 'archived' : 'open',
      updatedAt: serverTimestamp(),
    });
    if (params.flagId && params.flagResolution) {
      batch.update(doc(db, 'moderationFlags', params.flagId), {
        status: params.flagResolution,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `reports/${params.reportId}`);
  }
}
