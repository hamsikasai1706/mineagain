import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  auth,
  FirebaseConnectionState,
  isUserAdmin,
  signInWithGoogle,
  signOutUser,
  testFirestoreConnection,
} from './firebase';
import {
  AppNotification,
  ClaimStatus,
  ItemCategory,
  ItemReport,
  LanguageCode,
  NavPage,
  PrefillLostDraft,
  RecoveryClaim,
} from './types/mineagain';
import { TRANSLATIONS } from './i18n/translations';
import { SAMPLE_DEMO_REPORTS } from './data/sampleData';
import { checkAiStatus } from './services/aiService';
import {
  fetchPublicReports,
  fetchUserClaims,
  fetchUserNotifications,
  fetchUserReports,
  markNotificationRead,
  syncUserProfile,
} from './services/firestoreService';
import { Sidebar } from './components/Sidebar';
import { RightInsightsPanel } from './components/RightInsightsPanel';
import { MobileBottomNav, MobileHeader } from './components/MobileNav';
import { HomePage } from './components/HomePage';
import { ReportFormPage } from './components/ReportFormPage';
import { DiscoverSmartMatchPage } from './components/DiscoverSmartMatchPage';
import { HowItWorksPage } from './components/HowItWorksPage';
import { MyReportsPage } from './components/MyReportsPage';
import { AiAssistantPage } from './components/AiAssistantPage';
import { MemoryCluesPage } from './components/MemoryCluesPage';
import { SettingsPage } from './components/SettingsPage';
import { AdminModerationPage } from './components/AdminModerationPage';
import { AuthPage } from './components/AuthPage';
import { PrivateVerificationModal } from './components/PrivateVerificationModal';
import { NotificationsDrawer } from './components/NotificationsDrawer';
import { FlagReportModal } from './components/FlagReportModal';

export default function App() {
  const [activePage, setActivePage] = useState<NavPage>('home');
  const [language, setLanguage] = useState<LanguageCode>('en');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Firebase Auth & Connection Readiness
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [firebaseStatus, setFirebaseStatus] =
    useState<FirebaseConnectionState>('checking');
  const [aiAvailable, setAiAvailable] = useState(false);

  // Core Data State
  const [liveReports, setLiveReports] = useState<ItemReport[]>([]);
  const [userReports, setUserReports] = useState<ItemReport[]>([]);
  const [liveClaims, setLiveClaims] = useState<RecoveryClaim[]>([]);
  const [demoClaims, setDemoClaims] = useState<RecoveryClaim[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loadingUserData, setLoadingUserData] = useState(false);

  // Cross-view Interactive State
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<ItemCategory | 'All'>(
    'All'
  );
  const [selectedMatchTarget, setSelectedMatchTarget] =
    useState<ItemReport | null>(null);
  const [inspectedReport, setInspectedReport] = useState<ItemReport | null>(
    null
  );
  const [flaggingReport, setFlaggingReport] = useState<ItemReport | null>(null);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [prefillLostDraft, setPrefillLostDraft] =
    useState<PrefillLostDraft | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const t = TRANSLATIONS[language];
  const isAdmin = useMemo(
    () => isUserAdmin(user?.email, user?.emailVerified),
    [user?.email, user?.emailVerified]
  );

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 4500);
  }, []);

  // Boot: Check Firestore connection & Server AI status
  useEffect(() => {
    let active = true;
    testFirestoreConnection().then((status) => {
      if (active) setFirebaseStatus(status);
    });
    checkAiStatus().then((status) => {
      if (active) setAiAvailable(status.aiAvailable);
    });
    return () => {
      active = false;
    };
  }, []);

  // Auth Readiness Gate
  useEffect(() => {
    if (!auth) {
      setAuthReady(true);
      return;
    }
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const loadPublicReports = useCallback(async () => {
    if (firebaseStatus === 'unconfigured' || firebaseStatus === 'offline')
      return;
    try {
      const reps = await fetchPublicReports();
      setLiveReports(reps);
    } catch (err) {
      console.error('Failed to load public reports:', err);
    }
  }, [firebaseStatus]);

  const loadUserWorkspace = useCallback(async () => {
    if (!authReady || !user) {
      setUserReports([]);
      setLiveClaims([]);
      setNotifications([]);
      return;
    }
    setLoadingUserData(true);
    try {
      await syncUserProfile(language);
      const [uReps, uClaims, uNotifs] = await Promise.all([
        fetchUserReports(user.uid),
        fetchUserClaims(user.uid),
        fetchUserNotifications(user.uid),
      ]);
      setUserReports(uReps);
      setLiveClaims(uClaims);
      setNotifications(uNotifs);
    } catch (err) {
      console.error('Failed to load user workspace:', err);
    } finally {
      setLoadingUserData(false);
    }
  }, [authReady, user, language]);

  useEffect(() => {
    if (firebaseStatus === 'connected') {
      loadPublicReports();
    }
  }, [firebaseStatus, loadPublicReports]);

  useEffect(() => {
    if (authReady && firebaseStatus === 'connected') {
      loadUserWorkspace();
    }
  }, [authReady, firebaseStatus, loadUserWorkspace]);

  // Combined reports (Live Firestore reports first, followed by clearly labelled Sample Demo listings)
  const combinedReports = useMemo(() => {
    return [...liveReports, ...SAMPLE_DEMO_REPORTS];
  }, [liveReports]);

  const combinedClaims = useMemo(() => {
    return [...liveClaims, ...demoClaims];
  }, [liveClaims, demoClaims]);

  const unreadNotificationsCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const handleNavigate = (page: NavPage) => {
    if (page !== 'discover') {
      setCategoryFilter('All');
    }
    setActivePage(page);
    setSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLanguageChange = (lang: LanguageCode) => {
    setLanguage(lang);
    if (user) {
      syncUserProfile(lang).catch(() => undefined);
    }
  };

  const handleSearchFromHome = (query: string) => {
    setCategoryFilter('All');
    setSearchQuery(query);
    setActivePage('discover');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectCategoryFromHome = (category: ItemCategory) => {
    setSearchQuery('');
    setCategoryFilter(category);
    setActivePage('discover');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRunSmartMatchFor = (report: ItemReport) => {
    setSelectedMatchTarget(report);
    setCategoryFilter('All');
    setActivePage('discover');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleReportCreated = (report: ItemReport) => {
    setLiveReports((prev) => [report, ...prev]);
    setUserReports((prev) => [report, ...prev]);
    showToast(`Published "${report.itemName}" to Cloud Firestore.`);
  };

  const handleClaimSubmitted = (claim: RecoveryClaim) => {
    if (claim.id.startsWith('demo_claim_')) {
      setDemoClaims((prev) => [claim, ...prev]);
    } else {
      setLiveClaims((prev) => [claim, ...prev]);
    }
    showToast('Recovery request sent with sealed private verification answers.');
  };

  const handleUpdateDemoClaim = (
    claimId: string,
    nextStatus: ClaimStatus,
    label: string,
    handoverNote?: string
  ) => {
    setDemoClaims((prev) =>
      prev.map((c) => {
        if (c.id !== claimId) return c;
        const nowIso = new Date().toISOString();
        return {
          ...c,
          status: nextStatus,
          handoverNote:
            handoverNote !== undefined ? handoverNote : c.handoverNote,
          updatedAtIso: nowIso,
          timeline: [
            ...c.timeline,
            {
              step: nextStatus,
              label,
              timestampIso: nowIso,
              actor: user?.displayName || 'Demo Reviewer',
            },
          ],
        };
      })
    );
  };

  const handleMarkNotificationRead = async (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
    try {
      await markNotificationRead(id);
    } catch {
      // Non-fatal
    }
  };

  const handleGoogleSignIn = async () => {
    await signInWithGoogle();
    showToast('Signed in with Google.');
  };

  const handleSignOut = async () => {
    await signOutUser();
    setUserReports([]);
    setLiveClaims([]);
    setNotifications([]);
    handleNavigate('home');
    showToast('Signed out.');
  };

  const handlePrefillLostReport = (draft: PrefillLostDraft) => {
    setPrefillLostDraft(draft);
    handleNavigate('report-lost');
  };

  const handleClearPrefill = useCallback(() => {
    setPrefillLostDraft(null);
  }, []);

  return (
    <div className="min-h-screen flex flex-col text-[#29243D]">
      {/* Compact Header for Tablet & Mobile (< xl) */}
      <MobileHeader
        activePage={activePage}
        unreadNotifications={unreadNotificationsCount}
        onNavigate={handleNavigate}
        onOpenSidebar={() => setSidebarOpen(true)}
        onOpenNotifications={() => setNotificationsOpen(true)}
      />

      {/* Toast Notification Banner */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-6 right-5 z-50 max-w-sm bg-gradient-to-r from-[#29243D] to-[#463667] text-white text-xs font-medium px-4 py-3 rounded-2xl shadow-lg border border-[#DCC5FA]/30"
        >
          {toastMessage}
        </div>
      )}

      {/* Desktop Grid Shell (md+):
          - Column 1 (250px): Fixed far-left Sidebar (always visible, stays fixed while content scrolls)
          - Column 2 (1fr): Main dashboard starting immediately to the right of the sidebar (never overlaps)
          - Inside Column 2: Center Main Content + Right Insights Panel (side-by-side on xl+, stacked below on md-lg) */}
      <div className="flex-1 w-full md:grid md:grid-cols-[250px_minmax(0,1fr)]">
        {/* LEFT PANEL — FIXED 250px SIDEBAR (Column 1 track reserves 250px space) */}
        <div className="md:w-[250px] shrink-0">
          <Sidebar
            activePage={activePage}
            onNavigate={handleNavigate}
            user={user}
            isAdmin={isAdmin}
            t={t}
            mobileOpen={sidebarOpen}
            onCloseMobile={() => setSidebarOpen(false)}
          />
        </div>

        {/* MAIN WORKSPACE — STARTS IMMEDIATELY TO THE RIGHT OF THE 250px SIDEBAR */}
        <div className="min-w-0 w-full px-4 sm:px-6 lg:px-7 py-5 pb-24 md:pb-8">
          <div className="w-full max-w-[1260px] mx-auto flex flex-col xl:flex-row gap-6 items-start">
            {/* CENTER PANEL — MAIN CONTENT */}
            <main className="flex-1 min-w-0 w-full">
            {activePage === 'home' && (
              <HomePage
                user={user}
                reports={combinedReports}
                liveReports={liveReports}
                claims={combinedClaims}
                aiAvailable={aiAvailable}
                onNavigate={handleNavigate}
                onSearchSubmit={handleSearchFromHome}
                onSelectCategory={handleSelectCategoryFromHome}
                onInspectReport={setInspectedReport}
                onRunSmartMatchFor={handleRunSmartMatchFor}
                t={t}
              />
            )}

            {activePage === 'report-lost' && (
              <ReportFormPage
                reportType="lost"
                user={user}
                existingReports={combinedReports}
                prefillDraft={prefillLostDraft}
                onClearPrefill={handleClearPrefill}
                onReportCreated={handleReportCreated}
                onNavigate={handleNavigate}
                onRunSmartMatchFor={handleRunSmartMatchFor}
                onInspectReport={setInspectedReport}
                t={t}
              />
            )}

            {activePage === 'report-found' && (
              <ReportFormPage
                reportType="found"
                user={user}
                existingReports={combinedReports}
                onReportCreated={handleReportCreated}
                onNavigate={handleNavigate}
                onRunSmartMatchFor={handleRunSmartMatchFor}
                onInspectReport={setInspectedReport}
                t={t}
              />
            )}

            {activePage === 'discover' && (
              <DiscoverSmartMatchPage
                reports={combinedReports}
                claims={combinedClaims}
                initialSearchQuery={searchQuery}
                initialCategoryFilter={categoryFilter}
                selectedTargetForMatch={selectedMatchTarget}
                aiAvailable={aiAvailable}
                onSelectTargetForMatch={setSelectedMatchTarget}
                onInspectReport={setInspectedReport}
                onFlagReport={setFlaggingReport}
              />
            )}

            {activePage === 'how-it-works' && (
              <HowItWorksPage onNavigate={handleNavigate} />
            )}

            {activePage === 'my-reports' && (
              <MyReportsPage
                user={user}
                userReports={userReports}
                allReports={combinedReports}
                claims={combinedClaims}
                loading={loadingUserData}
                onNavigate={handleNavigate}
                onRunSmartMatchFor={handleRunSmartMatchFor}
                onRefreshData={async () => {
                  await Promise.all([loadPublicReports(), loadUserWorkspace()]);
                }}
                onReportUpdated={showToast}
                onUpdateDemoClaim={handleUpdateDemoClaim}
                t={t}
              />
            )}

            {activePage === 'assistant' && (
              <AiAssistantPage
                language={language}
                aiAvailable={aiAvailable}
                onNavigate={handleNavigate}
              />
            )}

            {activePage === 'memory-clues' && (
              <MemoryCluesPage
                language={language}
                t={t}
                onPrefillLostReport={handlePrefillLostReport}
              />
            )}

            {activePage === 'settings' && (
              <SettingsPage
                user={user}
                isAdmin={isAdmin}
                language={language}
                firebaseStatus={firebaseStatus}
                aiAvailable={aiAvailable}
                onLanguageChange={handleLanguageChange}
                onNavigate={handleNavigate}
                onOpenNotifications={() => setNotificationsOpen(true)}
                onSignOut={handleSignOut}
              />
            )}

            {activePage === 'admin' && (
              <AdminModerationPage
                user={user}
                isAdmin={isAdmin}
                onRefreshPublicReports={loadPublicReports}
              />
            )}

            {activePage === 'auth' && (
              <AuthPage
                user={user}
                firebaseStatus={firebaseStatus}
                onGoogleSignIn={handleGoogleSignIn}
                onSignOut={handleSignOut}
                onNavigate={handleNavigate}
              />
            )}
          </main>

            {/* RIGHT PANEL — INSIGHTS */}
            <RightInsightsPanel
              liveReports={liveReports}
              liveClaims={liveClaims}
              notifications={notifications}
              aiAvailable={aiAvailable}
              onOpenNotifications={() => setNotificationsOpen(true)}
              onMarkNotificationRead={handleMarkNotificationRead}
              onNavigate={handleNavigate}
            />
          </div>
        </div>
      </div>

      {/* Mobile Bottom Navigation (< md) */}
      <MobileBottomNav activePage={activePage} onNavigate={handleNavigate} />

      {/* Item Details & Private Ownership Verification Modal */}
      <PrivateVerificationModal
        report={inspectedReport}
        user={user}
        onClose={() => setInspectedReport(null)}
        onNavigate={handleNavigate}
        onClaimSubmitted={handleClaimSubmitted}
      />

      {/* Flag Suspicious/Duplicate Listing Modal */}
      <FlagReportModal
        report={flaggingReport}
        onClose={() => setFlaggingReport(null)}
        onFlagged={() =>
          showToast('Listing flagged for Admin Moderation review.')
        }
      />

      {/* Functional Notifications Drawer */}
      <NotificationsDrawer
        open={notificationsOpen}
        notifications={notifications}
        onClose={() => setNotificationsOpen(false)}
        onMarkRead={handleMarkNotificationRead}
        onNavigate={handleNavigate}
      />
    </div>
  );
}
