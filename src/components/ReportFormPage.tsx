import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Compass,
  ImagePlus,
  Lock,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  ContactMethod,
  ITEM_CATEGORIES,
  ItemCategory,
  ItemReport,
  NavPage,
  PrefillLostDraft,
  ReportType,
} from '../types/mineagain';
import { Translations } from '../i18n/translations';
import { createItemReport } from '../services/firestoreService';
import { uploadItemPhoto } from '../services/aiService';
import { detectPossibleDuplicates } from '../utils/matching';
import { ItemPhoto } from './ItemPhoto';

interface ReportFormPageProps {
  reportType: ReportType;
  user: User | null;
  existingReports: ItemReport[];
  prefillDraft?: PrefillLostDraft | null;
  onClearPrefill?: () => void;
  onReportCreated: (report: ItemReport) => void;
  onNavigate: (page: NavPage) => void;
  onRunSmartMatchFor: (report: ItemReport) => void;
  onInspectReport: (report: ItemReport) => void;
  t: Translations;
}

export const ReportFormPage: React.FC<ReportFormPageProps> = ({
  reportType,
  user,
  existingReports,
  prefillDraft,
  onClearPrefill,
  onReportCreated,
  onNavigate,
  onRunSmartMatchFor,
  onInspectReport,
  t,
}) => {
  const todayStr = new Date().toISOString().slice(0, 10);

  const [itemName, setItemName] = useState('');
  const [category, setCategory] = useState<ItemCategory>('Electronics');
  const [description, setDescription] = useState('');
  const [eventDate, setEventDate] = useState(todayStr);
  const [location, setLocation] = useState('');
  const [color, setColor] = useState('');
  const [identifyingFeatures, setIdentifyingFeatures] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [contactMethod, setContactMethod] = useState<ContactMethod>('in_app');
  const [contactValue, setContactValue] = useState('');
  const [finderSecretNotes, setFinderSecretNotes] = useState('');
  const [q1, setQ1] = useState('');
  const [q2, setQ2] = useState('');
  const [q3, setQ3] = useState('');

  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [createdReport, setCreatedReport] = useState<ItemReport | null>(null);
  const [acknowledgedDuplicateId, setAcknowledgedDuplicateId] = useState('');

  useEffect(() => {
    setCreatedReport(null);
    setFormError(null);
    setFieldErrors({});
    setAcknowledgedDuplicateId('');
    if (reportType === 'lost' && prefillDraft) {
      if (prefillDraft.itemName) setItemName(prefillDraft.itemName);
      if (prefillDraft.location) setLocation(prefillDraft.location);
      if (prefillDraft.description) setDescription(prefillDraft.description);
      onClearPrefill?.();
    }
  }, [reportType, prefillDraft, onClearPrefill]);

  const possibleDuplicates = useMemo(
    () =>
      detectPossibleDuplicates(
        { type: reportType, itemName, category, location, color, eventDate },
        existingReports
      ),
    [reportType, itemName, category, location, color, eventDate, existingReports]
  );

  const [photoStorageLabel, setPhotoStorageLabel] = useState<string | null>(null);

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError(null);
    setUploadingPhoto(true);
    try {
      const uploaded = await uploadItemPhoto(file);
      setImageUrl(uploaded.url);
      setPhotoStorageLabel(
        uploaded.storageProvider === 'firebase_storage'
          ? 'Saved to Firebase Storage'
          : 'Saved to MineAgain Media Storage'
      );
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Photo upload failed.');
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const validate = (): boolean => {
    const errors: Record<string, string> = {};
    if (itemName.trim().length < 2)
      errors.itemName = 'Enter a clear item name (at least 2 characters).';
    if (description.trim().length < 10)
      errors.description = 'Add a helpful description (at least 10 characters).';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(eventDate))
      errors.eventDate = 'Select a valid date.';
    if (location.trim().length < 2)
      errors.location = 'Enter an approximate neighbourhood, venue, or transit stop.';
    if (color.trim().length < 2)
      errors.color = 'Specify the primary colour or material finish.';
    if (contactMethod !== 'in_app' && contactValue.trim().length < 4) {
      errors.contactValue =
        'Provide your private email or phone number for your chosen contact preference.';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!user) {
      setFormError('Please sign in with Google first so your report persists in Cloud Firestore.');
      return;
    }

    if (!validate()) return;

    setSubmitting(true);
    try {
      const questions =
        reportType === 'found'
          ? [q1, q2, q3].map((q) => q.trim()).filter(Boolean)
          : [];

      const report = await createItemReport({
        type: reportType,
        itemName,
        category,
        description,
        eventDate,
        location,
        color,
        identifyingFeatures,
        imageUrl,
        contactMethod,
        contactValue,
        finderSecretNotes: reportType === 'found' ? finderSecretNotes : '',
        verificationQuestions: questions,
        duplicateOfId: acknowledgedDuplicateId || (possibleDuplicates[0]?.report.id ?? ''),
      });

      setCreatedReport(report);
      onReportCreated(report);

      setItemName('');
      setDescription('');
      setLocation('');
      setColor('');
      setIdentifyingFeatures('');
      setImageUrl('');
      setPhotoStorageLabel(null);
      setContactValue('');
      setFinderSecretNotes('');
      setQ1('');
      setQ2('');
      setQ3('');
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Unable to save report. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const isLost = reportType === 'lost';
  const inputCls =
    'w-full h-11 px-4 rounded-2xl border border-[#DCC5FA]/70 text-sm text-[#29243D] bg-[#FAF7FE]/60 placeholder:text-[#858095] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#B77BEA]';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <p
            className={`text-xs font-bold ${
              isLost ? 'text-[#C23B9B]' : 'text-[#7C45C8]'
            }`}
          >
            {isLost
              ? 'Lost Item Report · Saved to Cloud Firestore'
              : 'Found Item Report · Saved to Cloud Firestore'}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#29243D] tracking-tight">
            {isLost ? t.forms.lostTitle : t.forms.foundTitle}
          </h1>
          <p className="text-sm text-[#6E6882] max-w-2xl leading-relaxed">
            {isLost ? t.forms.lostSubtitle : t.forms.foundSubtitle}
          </p>
        </div>

        {isLost && (
          <button
            type="button"
            onClick={() => onNavigate('memory-clues')}
            className="h-9 px-4 rounded-full bg-white border border-[#DCC5FA] text-xs font-semibold text-[#7C45C8] hover:bg-[#FAF7FE] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 self-start sm:self-end"
          >
            <Compass className="w-3.5 h-3.5" />
            Not sure where? Try Memory Clues
          </button>
        )}
      </div>

      {/* Sign-in Prompt */}
      {!user && (
        <div className="candy-card rounded-[24px] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-0.5">
            <p className="text-sm font-bold text-[#29243D]">
              Sign in required to publish persistent reports
            </p>
            <p className="text-xs text-[#6E6882]">
              Signing in with Google links your report to your account and isolates private contact details securely.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('auth')}
            className="candy-gradient-btn h-10 px-5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0"
          >
            Sign In with Google
          </button>
        </div>
      )}

      {/* Success Card */}
      {createdReport && (
        <div
          role="status"
          className="candy-card rounded-[24px] p-6 border-[#B77BEA] bg-gradient-to-r from-[#FDF4FA] via-white to-[#EFF8FE] space-y-4"
        >
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#DCC5FA]/50 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5 text-[#7C45C8]" />
            </div>
            <div className="space-y-1">
              <h2 className="font-display text-base font-bold text-[#29243D]">
                Report published to Cloud Firestore
              </h2>
              <p className="text-xs sm:text-sm text-[#6E6882]">
                <strong className="text-[#29243D]">{createdReport.itemName}</strong> is now live and searchable. Your private contact details remain hidden from public listings.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onRunSmartMatchFor(createdReport)}
              className="candy-gradient-btn h-10 px-5 rounded-full text-xs font-semibold inline-flex items-center gap-2"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Run AI SmartMatch Now
            </button>
            <button
              type="button"
              onClick={() => onNavigate('my-reports')}
              className="h-10 px-4 rounded-full bg-white border border-[#DCC5FA] text-xs font-semibold text-[#29243D] hover:bg-[#FAF7FE]"
            >
              View in My Reports
            </button>
          </div>
        </div>
      )}

      {/* Live Duplicate Report Detection Alert */}
      {possibleDuplicates.length > 0 && (
        <div
          role="alert"
          className="rounded-[24px] p-5 bg-[#FDF4FA] border border-[#F5A9D6] space-y-3"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-[#C23B9B] shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="text-sm font-bold text-[#29243D]">
                Possible duplicate {isLost ? 'lost' : 'found'} report detected
              </p>
              <p className="text-xs text-[#6E6882]">
                Check if this belonging was already posted. Submitting anyway will flag it for duplicate moderation review.
              </p>
            </div>
          </div>
          <div className="space-y-2 pl-8">
            {possibleDuplicates.map(({ report, similarityScore, reason }) => (
              <div
                key={report.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white border border-[#DCC5FA]/60 rounded-2xl px-4 py-2.5"
              >
                <div>
                  <p className="text-xs sm:text-sm font-bold text-[#29243D]">
                    {report.itemName}{' '}
                    <span className="font-mono text-xs text-[#C23B9B] tabular-nums">
                      ({similarityScore}% similar)
                    </span>
                  </p>
                  <p className="text-[11px] text-[#6E6882]">
                    {report.location} · {report.eventDate} · {reason}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onInspectReport(report)}
                  className="text-xs font-semibold text-[#9652D4] hover:text-[#EB65C5] whitespace-nowrap shrink-0"
                >
                  Inspect existing →
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main White Rounded Form Card */}
      <form
        onSubmit={handleSubmit}
        noValidate
        className="candy-card rounded-[28px] p-6 sm:p-8 space-y-7"
      >
        {formError && (
          <div
            role="alert"
            className="p-4 rounded-2xl bg-[#FDF4FA] border border-[#F5A9D6] text-xs font-semibold text-[#B32D87]"
          >
            {formError}
          </div>
        )}

        {/* Section 1 */}
        <div className="space-y-5">
          <h2 className="font-display text-base font-bold text-[#29243D]">
            1. Item Details
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="itemName" className="block text-xs font-semibold text-[#29243D] mb-1.5">
                {t.forms.itemName} <span className="text-[#C23B9B]">*</span>
              </label>
              <input
                id="itemName"
                type="text"
                maxLength={120}
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                placeholder={
                  isLost
                    ? 'e.g., Navy Wireless Headphones in Grey Case'
                    : 'e.g., Brown Leather Bifold Wallet'
                }
                className={inputCls}
                required
              />
              {fieldErrors.itemName && (
                <p className="text-xs text-[#C23B9B] mt-1">{fieldErrors.itemName}</p>
              )}
            </div>

            <div>
              <label htmlFor="category" className="block text-xs font-semibold text-[#29243D] mb-1.5">
                {t.forms.category} <span className="text-[#C23B9B]">*</span>
              </label>
              <select
                id="category"
                value={category}
                onChange={(e) => setCategory(e.target.value as ItemCategory)}
                className={inputCls}
              >
                {ITEM_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="description" className="block text-xs font-semibold text-[#29243D] mb-1.5">
              {t.forms.description} <span className="text-[#C23B9B]">*</span>
            </label>
            <textarea
              id="description"
              rows={4}
              maxLength={1500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={
                isLost
                  ? 'Describe when and where you noticed it missing, brand/model, and visible exterior traits. Avoid posting ID numbers or passwords.'
                  : 'Describe where you found the item and visible exterior details. Do NOT reveal full names on IDs, card numbers, or hidden contents.'
              }
              className="w-full p-4 rounded-2xl border border-[#DCC5FA]/70 text-sm text-[#29243D] bg-[#FAF7FE]/60 placeholder:text-[#858095] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#B77BEA]"
              required
            />
            <div className="flex justify-between mt-1">
              {fieldErrors.description ? (
                <p className="text-xs text-[#C23B9B]">{fieldErrors.description}</p>
              ) : (
                <span className="text-[11px] text-[#6E6882]">
                  Public description used by SmartMatch
                </span>
              )}
              <span className="text-[11px] text-[#6E6882] tabular-nums">
                {description.length}/1500
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="eventDate" className="block text-xs font-semibold text-[#29243D] mb-1.5">
                {isLost ? t.forms.dateLost : t.forms.dateFound}{' '}
                <span className="text-[#C23B9B]">*</span>
              </label>
              <input
                id="eventDate"
                type="date"
                max={todayStr}
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className={inputCls}
                required
              />
              {fieldErrors.eventDate && (
                <p className="text-xs text-[#C23B9B] mt-1">{fieldErrors.eventDate}</p>
              )}
            </div>

            <div>
              <label htmlFor="location" className="block text-xs font-semibold text-[#29243D] mb-1.5">
                {t.forms.location} <span className="text-[#C23B9B]">*</span>
              </label>
              <input
                id="location"
                type="text"
                maxLength={180}
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g., Central Metro Concourse or Jubilee Hills Cafe"
                className={inputCls}
                required
              />
              {fieldErrors.location && (
                <p className="text-xs text-[#C23B9B] mt-1">{fieldErrors.location}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="color" className="block text-xs font-semibold text-[#29243D] mb-1.5">
                {t.forms.color} <span className="text-[#C23B9B]">*</span>
              </label>
              <input
                id="color"
                type="text"
                maxLength={80}
                value={color}
                onChange={(e) => setColor(e.target.value)}
                placeholder="e.g., Matte Midnight Navy & Silver"
                className={inputCls}
                required
              />
              {fieldErrors.color && (
                <p className="text-xs text-[#C23B9B] mt-1">{fieldErrors.color}</p>
              )}
            </div>

            <div>
              <label htmlFor="identifyingFeatures" className="block text-xs font-semibold text-[#29243D] mb-1.5">
                {t.forms.identifyingFeatures}
              </label>
              <input
                id="identifyingFeatures"
                type="text"
                maxLength={600}
                value={identifyingFeatures}
                onChange={(e) => setIdentifyingFeatures(e.target.value)}
                placeholder="e.g., Brass corner trim, braided coral cord, compass pin"
                className={inputCls}
              />
            </div>
          </div>
        </div>

        {/* Section 2: Photograph Upload */}
        <div className="pt-6 border-t border-[#DCC5FA]/40 space-y-3.5">
          <h2 className="font-display text-base font-bold text-[#29243D]">
            2. {t.forms.uploadPhoto}
          </h2>
          <p className="text-xs text-[#6E6882]">
            Uploading a clear photograph enables Gemini SmartMatch to compare visual appearance alongside descriptions (JPG, PNG, or WebP up to 4 MB).
          </p>

          {imageUrl ? (
            <div className="flex flex-col sm:flex-row items-start gap-4">
              <div className="w-52 h-36 rounded-2xl overflow-hidden border border-[#DCC5FA] shrink-0">
                <ItemPhoto
                  src={imageUrl}
                  alt="Uploaded item preview"
                  category={category}
                  className="w-full h-full"
                />
              </div>
              <div className="space-y-2">
                <p className="text-sm font-bold text-[#7C45C8]">
                  Photograph uploaded & ready for SmartMatch
                </p>
                {photoStorageLabel && (
                  <p className="text-xs text-[#6E6882]">{photoStorageLabel}</p>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setImageUrl('');
                    setPhotoStorageLabel(null);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C23B9B] hover:underline"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remove photograph
                </button>
              </div>
            </div>
          ) : (
            <label className="flex flex-col items-center justify-center border-2 border-dashed border-[#DCC5FA] rounded-2xl p-6 bg-gradient-to-br from-[#FDF4FA]/60 via-[#FAF7FE]/60 to-[#EFF8FE]/60 hover:border-[#B77BEA] transition-colors cursor-pointer">
              {uploadingPhoto ? (
                <div className="flex items-center gap-2 text-sm font-semibold text-[#29243D]">
                  <Upload className="w-4 h-4 animate-bounce text-[#B77BEA]" />
                  Uploading photograph…
                </div>
              ) : (
                <>
                  <div className="w-11 h-11 rounded-2xl bg-[#DCC5FA]/45 flex items-center justify-center text-[#29243D] mb-2">
                    <ImagePlus className="w-5 h-5" />
                  </div>
                  <span className="text-sm font-bold text-[#29243D]">
                    Click to select an item photo
                  </span>
                  <span className="text-xs text-[#6E6882] mt-0.5">
                    JPG, PNG, or WebP up to 4 MB
                  </span>
                </>
              )}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handlePhotoChange}
                disabled={uploadingPhoto}
                className="sr-only"
              />
            </label>
          )}
        </div>

        {/* Section 3 (Found Only): Private Verification Questions */}
        {!isLost && (
          <div className="pt-6 border-t border-[#DCC5FA]/40 space-y-4">
            <div>
              <h2 className="font-display text-base font-bold text-[#29243D]">
                3. Private Verification Questions (Optional)
              </h2>
              <p className="text-xs text-[#6E6882] mt-0.5">
                Add 1–3 questions only the true owner would know. Hidden from public cards and shown only inside Private Ownership Verification.
              </p>
            </div>
            <div className="space-y-3">
              <input
                type="text"
                maxLength={200}
                value={q1}
                onChange={(e) => setQ1(e.target.value)}
                aria-label="Private verification question 1"
                placeholder="Question 1: e.g., What wallpaper or sticker is on the inside/back?"
                className={inputCls}
              />
              <input
                type="text"
                maxLength={200}
                value={q2}
                onChange={(e) => setQ2(e.target.value)}
                aria-label="Private verification question 2"
                placeholder="Question 2: e.g., What small accessory or card is tucked inside?"
                className={inputCls}
              />
              <input
                type="text"
                maxLength={200}
                value={q3}
                onChange={(e) => setQ3(e.target.value)}
                aria-label="Private verification question 3"
                placeholder="Question 3 (optional): e.g., Are there any engraved initials?"
                className={inputCls}
              />
            </div>

            <div>
              <label htmlFor="finderSecretNotes" className="block text-xs font-semibold text-[#29243D] mb-1.5">
                Finder private notes (strictly isolated — only you & moderators can see)
              </label>
              <textarea
                id="finderSecretNotes"
                rows={2}
                maxLength={800}
                value={finderSecretNotes}
                onChange={(e) => setFinderSecretNotes(e.target.value)}
                placeholder="e.g., Left at Metro Station Security Desk #2, receipt number 4412"
                className="w-full p-3.5 rounded-2xl border border-[#DCC5FA]/70 text-sm text-[#29243D] bg-[#FAF7FE]/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#B77BEA]"
              />
            </div>
          </div>
        )}

        {/* Contact Preference */}
        <div className="pt-6 border-t border-[#DCC5FA]/40 space-y-4">
          <div className="flex items-start gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#A9D9F5]/45 flex items-center justify-center shrink-0">
              <Lock className="w-4 h-4 text-[#29243D]" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-[#29243D]">
                {isLost ? '3.' : '4.'} {t.forms.contactPref}
              </h2>
              <p className="text-xs text-[#6E6882] mt-0.5">{t.forms.privacyNotice}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {(
              [
                { value: 'in_app', label: 'In-App Recovery Portal', hint: 'Recommended · Zero personal info shared' },
                { value: 'masked_email', label: 'Private Email Relay', hint: 'Stored privately, never shown publicly' },
                { value: 'masked_phone', label: 'Private Phone Relay', hint: 'Stored privately, released on handover' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setContactMethod(opt.value)}
                className={`text-left p-3.5 rounded-2xl border transition-all ${
                  contactMethod === opt.value
                    ? 'border-[#B77BEA] bg-[#FAF7FE] shadow-xs'
                    : 'border-[#DCC5FA]/50 bg-white hover:bg-[#FAF7FE]/60'
                }`}
              >
                <p className="text-xs sm:text-sm font-bold text-[#29243D]">{opt.label}</p>
                <p className="text-[11px] text-[#6E6882] mt-0.5">{opt.hint}</p>
              </button>
            ))}
          </div>

          {contactMethod !== 'in_app' && (
            <div>
              <label htmlFor="contactValue" className="block text-xs font-semibold text-[#29243D] mb-1.5">
                {t.forms.contactValue} <span className="text-[#C23B9B]">*</span>
              </label>
              <input
                id="contactValue"
                type={contactMethod === 'masked_email' ? 'email' : 'tel'}
                maxLength={160}
                value={contactValue}
                onChange={(e) => setContactValue(e.target.value)}
                placeholder={
                  contactMethod === 'masked_email'
                    ? 'name@example.com (stored privately)'
                    : '+91 98XXX XXXXX (stored privately)'
                }
                className={inputCls}
              />
              {fieldErrors.contactValue && (
                <p className="text-xs text-[#C23B9B] mt-1">{fieldErrors.contactValue}</p>
              )}
            </div>
          )}
        </div>

        {/* Submit */}
        <div className="pt-5 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 border-t border-[#DCC5FA]/40">
          <p className="text-xs text-[#6E6882]">
            Saved permanently in Cloud Firestore and scanned for duplicates.
          </p>
          <button
            type="submit"
            disabled={submitting || uploadingPhoto || !user}
            className="candy-gradient-btn h-12 px-7 rounded-full text-sm font-semibold disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
          >
            {submitting
              ? 'Saving to Firestore…'
              : isLost
              ? t.forms.submitLost
              : t.forms.submitFound}
            {!submitting && <ArrowRight className="w-4 h-4" />}
          </button>
        </div>
      </form>
    </div>
  );
};
