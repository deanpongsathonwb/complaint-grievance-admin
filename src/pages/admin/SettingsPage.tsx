import { useEffect, useState } from 'react';
import ui from '../../constants/ui.json';
import { useAppStore } from '../../stores/app.store';
import { useAuthStore } from '../../stores/auth.store';
import { useUiStore } from '../../stores/ui.store';
import type { FaqRecord, NewsRecord, SystemSettings } from '../../types/common.types';
import { getNewsImages } from '../../utils/images';
import { validatePasswordStrength } from '../../utils/passwordPolicy';
import { isGasEnvironment } from '../../utils/runtimeEnv';
import { segmentThaiText } from '../../utils/textWrap';
import { AppIcon } from '../../components/common/AppIcon';
import { ConfirmDialog } from '../../components/dialogs/ConfirmDialog';

type SettingsTab = 'general' | 'workflow' | 'news' | 'faq' | 'security' | 'backup';

interface BackupItem {
  id: string;
  name: string;
  url: string;
  status: string;
  fileCount: number;
  createdAt: string;
}

export default function SettingsPage() {
  const currentUser = useAuthStore((s) => s.currentUser);
  const sessionId = useAuthStore((s) => s.sessionId);
  const users = useAppStore((s) => s.users);
  const hydrateFromServer = useAppStore((s) => s.hydrateFromServer);
  const settings = useAppStore((s) => s.settings);
  const news = useAppStore((s) => s.news);
  const faqs = useAppStore((s) => s.faqs);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const saveNews = useAppStore((s) => s.saveNews);
  const deleteNews = useAppStore((s) => s.deleteNews);
  const saveFaq = useAppStore((s) => s.saveFaq);
  const deleteFaq = useAppStore((s) => s.deleteFaq);
  const addToast = useUiStore((s) => s.addToast);

  const [activeTab, setActiveTab] = useState<SettingsTab>('general');
  const [form, setForm] = useState<SystemSettings>(settings);

  const [currPwd, setCurrPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmNewPwd, setConfirmNewPwd] = useState('');
  const [isChangingPwd, setIsChangingPwd] = useState(false);

  const [transferTargetId, setTransferTargetId] = useState('');
  const [transferPwd, setTransferPwd] = useState('');
  const [transferConfirmOpen, setTransferConfirmOpen] = useState(false);
  const [isTransferring, setIsTransferring] = useState(false);

  const [retentionCount, setRetentionCount] = useState(5);
  const [isBackingUp, setIsBackingUp] = useState(false);
  const [backupProgress, setBackupProgress] = useState<{
    copied: number;
    total: number;
    status: string;
  } | null>(null);
  const [backupHistory, setBackupHistory] = useState<BackupItem[]>([]);
  const [isExportingPortable, setIsExportingPortable] = useState(false);
  const [isPurgingRetention, setIsPurgingRetention] = useState(false);

  const loadBackupHistory = () => {
    if (!isGasEnvironment() || !sessionId) return;
    const g = (
      globalThis as {
        google?: {
          script?: {
            run?: {
              withSuccessHandler: (cb: (res: { ok?: boolean; backups?: BackupItem[] } | null) => void) => {
                withFailureHandler: (cb: () => void) => {
                  listSystemBackups?: (sid: string) => void;
                };
              };
            };
          };
        };
      }
    ).google;
    g?.script?.run
      ?.withSuccessHandler((res) => {
        if (res?.ok && Array.isArray(res.backups)) {
          setBackupHistory(res.backups);
        }
      })
      .withFailureHandler(() => {})
      .listSystemBackups?.(sessionId);
  };

  useEffect(() => {
    if (activeTab === 'backup') {
      loadBackupHistory();
    }
  }, [activeTab, sessionId]);

  const [newsTitle, setNewsTitle] = useState('');
  const [newsCategory, setNewsCategory] = useState('');
  const [newsSummary, setNewsSummary] = useState('');
  const [newsContent, setNewsContent] = useState('');
  const [editingNewsId, setEditingNewsId] = useState<string | undefined>(undefined);

  const [faqQuestion, setFaqQuestion] = useState('');
  const [faqAnswer, setFaqAnswer] = useState('');
  const [editingFaqId, setEditingFaqId] = useState<string | undefined>(undefined);
  const [pendingDelete, setPendingDelete] = useState<{ type: 'news' | 'faq'; id: string } | null>(
    null
  );

  if (!currentUser) return null;
  const actor = {
    id: currentUser.id,
    fullName: currentUser.fullName,
    role: currentUser.role,
  };

  const handleSaveSettings = () => {
    updateSettings(form, actor);
    addToast(ui.managementPages.settings.savedToast, 'success');
  };

  const handleSaveNewsItem = () => {
    if (!newsTitle.trim() || !newsSummary.trim()) return;
    const defaultImg = getNewsImages()[0]?.id ?? 'news-img-01';
    saveNews(
      {
        id: editingNewsId,
        title: newsTitle.trim(),
        category: newsCategory.trim() || ui.publicNav.news,
        summary: newsSummary.trim(),
        content: newsContent.trim() || newsSummary.trim(),
        imageId: defaultImg,
        publishedAt: new Date().toISOString(),
        isPublished: true,
        authorId: currentUser.id,
      },
      actor
    );
    addToast(ui.managementPages.settings.savedToast, 'success');
    setEditingNewsId(undefined);
    setNewsTitle('');
    setNewsCategory('');
    setNewsSummary('');
    setNewsContent('');
  };

  const handleEditNews = (item: NewsRecord) => {
    setEditingNewsId(item.id);
    setNewsTitle(item.title);
    setNewsCategory(item.category);
    setNewsSummary(item.summary);
    setNewsContent(item.content);
  };

  const handleSaveFaqItem = () => {
    if (!faqQuestion.trim() || !faqAnswer.trim()) return;
    saveFaq(
      {
        id: editingFaqId,
        question: faqQuestion.trim(),
        answer: faqAnswer.trim(),
        order: faqs.length + 1,
        isActive: true,
      },
      actor
    );
    addToast(ui.managementPages.settings.savedToast, 'success');
    setEditingFaqId(undefined);
    setFaqQuestion('');
    setFaqAnswer('');
  };

  const handleEditFaq = (item: FaqRecord) => {
    setEditingFaqId(item.id);
    setFaqQuestion(item.question);
    setFaqAnswer(item.answer);
  };

  return (
    <div className="space-y-6">
      {/* Tabs */}
      <div
        role="tablist"
        aria-label={ui.managementPages.settings.title}
        className="flex flex-wrap gap-2 border-b border-slate-200 pb-2"
      >
        {(Object.keys(ui.managementPages.settings.tabs) as Exclude<SettingsTab, 'security' | 'backup'>[]).map((tab) => (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={activeTab === tab}
            onClick={() => setActiveTab(tab)}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
              activeTab === tab
                ? 'bg-blue-800 text-white'
                : 'bg-white text-slate-700 hover:bg-slate-100'
            }`}
          >
            {ui.managementPages.settings.tabs[tab]}
          </button>
        ))}
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'security'}
          onClick={() => setActiveTab('security')}
          className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
            activeTab === 'security'
              ? 'bg-blue-800 text-white'
              : 'bg-white text-slate-700 hover:bg-slate-100'
          }`}
        >
          {ui.accountSecurity.tabLabel}
        </button>
        {currentUser.role === 'admin' && (
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'backup'}
            onClick={() => setActiveTab('backup')}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
              activeTab === 'backup'
                ? 'bg-blue-800 text-white'
                : 'bg-white text-slate-700 hover:bg-slate-100'
            }`}
          >
            {ui.systemBackup.tabLabel}
          </button>
        )}
      </div>

      {/* General Tab */}
      {activeTab === 'general' && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                {ui.managementPages.settings.fields.systemOwner}
              </label>
              <input
                type="text"
                value={form.systemOwner}
                onChange={(e) => setForm({ ...form, systemOwner: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                {ui.managementPages.settings.fields.organizationShortName}
              </label>
              <input
                type="text"
                value={form.organizationShortName}
                onChange={(e) => setForm({ ...form, organizationShortName: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700">
                {ui.managementPages.settings.fields.organizationAddress}
              </label>
              <input
                type="text"
                value={form.organizationAddress}
                onChange={(e) => setForm({ ...form, organizationAddress: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                {ui.managementPages.settings.fields.contactPhone}
              </label>
              <input
                type="text"
                value={form.contactPhone}
                onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                {ui.managementPages.settings.fields.contactHotline}
              </label>
              <input
                type="text"
                value={form.contactHotline}
                onChange={(e) => setForm({ ...form, contactHotline: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                {ui.managementPages.settings.fields.contactEmail}
              </label>
              <input
                type="email"
                value={form.contactEmail}
                onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                {ui.managementPages.settings.fields.officeHours}
              </label>
              <input
                type="text"
                value={form.officeHours}
                onChange={(e) => setForm({ ...form, officeHours: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700">
                {ui.managementPages.settings.fields.privacyPolicyText}
              </label>
              <textarea
                rows={3}
                value={form.privacyPolicyText}
                onChange={(e) => setForm({ ...form, privacyPolicyText: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700">
                {ui.managementPages.settings.fields.submissionGuidelines}
              </label>
              <textarea
                rows={2}
                value={form.submissionGuidelines}
                onChange={(e) => setForm({ ...form, submissionGuidelines: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="mt-6 flex justify-end">
            <button
              type="button"
              onClick={handleSaveSettings}
              className="rounded-lg bg-blue-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-900"
            >
              {ui.common.actions.save}
            </button>
          </div>
        </div>
      )}

      {/* Workflow Tab */}
      {activeTab === 'workflow' && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                {ui.managementPages.settings.fields.slaDefaultDays}
              </label>
              <input
                type="number"
                min={1}
                value={form.slaDefaultDays}
                onChange={(e) => setForm({ ...form, slaDefaultDays: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                {ui.managementPages.settings.fields.maxAttachments}
              </label>
              <input
                type="number"
                min={1}
                value={form.maxAttachments}
                onChange={(e) => setForm({ ...form, maxAttachments: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                {ui.managementPages.settings.fields.maxFileSizeMb}
              </label>
              <input
                type="number"
                min={1}
                value={form.maxFileSizeMb}
                onChange={(e) => setForm({ ...form, maxFileSizeMb: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="mt-5 space-y-3">
            <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-800">
              <input
                type="checkbox"
                checked={form.allowAnonymous}
                onChange={(e) => setForm({ ...form, allowAnonymous: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300 text-blue-700"
              />
              <span>{ui.managementPages.settings.fields.allowAnonymous}</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-800">
              <input
                type="checkbox"
                checked={Boolean(form.enableEmailNotification)}
                onChange={(e) => setForm({ ...form, enableEmailNotification: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300 text-blue-700"
              />
              <span>{ui.managementPages.settings.fields.enableEmailNotification}</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-800">
              <input
                type="checkbox"
                checked={form.enableLineNotification ?? true}
                onChange={(e) => setForm({ ...form, enableLineNotification: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300 text-blue-700"
              />
              <span>{ui.managementPages.settings.fields.enableLineNotification}</span>
            </label>
          </div>

          <div className="mt-6 flex justify-end">
            <button
              type="button"
              onClick={handleSaveSettings}
              className="rounded-lg bg-blue-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-900"
            >
              {ui.common.actions.save}
            </button>
          </div>
        </div>
      )}

      {/* News Management Tab */}
      {activeTab === 'news' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="space-y-3">
              <input
                type="text"
                value={newsTitle}
                onChange={(e) => setNewsTitle(e.target.value)}
                placeholder={ui.complaintsPage.columns.title}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                value={newsCategory}
                onChange={(e) => setNewsCategory(e.target.value)}
                placeholder={ui.complaintsPage.columns.category}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <textarea
                rows={2}
                value={newsSummary}
                onChange={(e) => setNewsSummary(e.target.value)}
                placeholder={ui.submitPage.fields.descriptionPlaceholder}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <textarea
                rows={3}
                value={newsContent}
                onChange={(e) => setNewsContent(e.target.value)}
                placeholder={ui.submitPage.fields.description}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <button
                type="button"
                onClick={handleSaveNewsItem}
                className="rounded-lg bg-blue-800 px-4 py-2 text-sm font-semibold text-white"
              >
                {ui.common.actions.save}
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {news.map((item) => (
              <div
                key={item.id}
                className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4"
              >
                <div className="min-w-0">
                  <p className="font-semibold leading-snug text-slate-900">
                    {segmentThaiText(item.title)}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {segmentThaiText(item.summary)}
                  </p>
                </div>
                <div className="flex shrink-0 gap-1">
                  <button
                    type="button"
                    onClick={() => handleEditNews(item)}
                    aria-label={ui.common.actions.edit}
                    className="rounded p-1.5 text-slate-600 hover:bg-slate-100"
                  >
                    <AppIcon name="edit" className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingDelete({ type: 'news', id: item.id })}
                    aria-label={ui.common.actions.delete}
                    className="rounded p-1.5 text-rose-600 hover:bg-rose-50"
                  >
                    <AppIcon name="trash" className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* FAQ Management Tab */}
      {activeTab === 'faq' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="space-y-3">
              <input
                type="text"
                value={faqQuestion}
                onChange={(e) => setFaqQuestion(e.target.value)}
                placeholder={ui.faqPage.title}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <textarea
                rows={4}
                value={faqAnswer}
                onChange={(e) => setFaqAnswer(e.target.value)}
                placeholder={ui.submitPage.fields.description}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <button
                type="button"
                onClick={handleSaveFaqItem}
                className="rounded-lg bg-blue-800 px-4 py-2 text-sm font-semibold text-white"
              >
                {ui.common.actions.save}
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {faqs.map((item) => (
              <div
                key={item.id}
                className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4"
              >
                <div className="min-w-0">
                  <p className="font-semibold leading-snug text-slate-900">
                    {segmentThaiText(item.question)}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {segmentThaiText(item.answer)}
                  </p>
                </div>
                <div className="flex shrink-0 gap-1">
                  <button
                    type="button"
                    onClick={() => handleEditFaq(item)}
                    aria-label={ui.common.actions.edit}
                    className="rounded p-1.5 text-slate-600 hover:bg-slate-100"
                  >
                    <AppIcon name="edit" className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingDelete({ type: 'faq', id: item.id })}
                    aria-label={ui.common.actions.delete}
                    className="rounded p-1.5 text-rose-600 hover:bg-rose-50"
                  >
                    <AppIcon name="trash" className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      {activeTab === 'security' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
            <h3 className="text-base font-bold text-slate-900">{ui.accountSecurity.changePasswordTitle}</h3>
            <p className="mt-1 text-xs text-slate-600">{ui.accountSecurity.changePasswordDesc}</p>
            <div className="mt-4 grid max-w-md gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  {ui.accountSecurity.currentPasswordLabel}
                </label>
                <input
                  type="password"
                  value={currPwd}
                  onChange={(e) => setCurrPwd(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  {ui.accountSecurity.newPasswordLabel}
                </label>
                <input
                  type="password"
                  value={newPwd}
                  onChange={(e) => setNewPwd(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  {ui.accountSecurity.confirmNewPasswordLabel}
                </label>
                <input
                  type="password"
                  value={confirmNewPwd}
                  onChange={(e) => setConfirmNewPwd(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <button
                type="button"
                disabled={isChangingPwd}
                onClick={async () => {
                  if (!currPwd || !newPwd) return;
                  if (!validatePasswordStrength(newPwd).valid) {
                    addToast(ui.accountSetup.policyTitle, 'error');
                    return;
                  }
                  if (newPwd !== confirmNewPwd) {
                    addToast(ui.accountSetup.passwordMismatch, 'error');
                    return;
                  }
                  if (!isGasEnvironment()) {
                    addToast(ui.accountSecurity.changePasswordSuccess, 'success');
                    setCurrPwd(''); setNewPwd(''); setConfirmNewPwd('');
                    return;
                  }
                  setIsChangingPwd(true);
                  try {
                    const g = (globalThis as { google?: { script?: { run?: { withSuccessHandler: (cb: (r: { ok?: boolean; error?: string } | null) => void) => { withFailureHandler: (cb: () => void) => { changeOwnPassword?: (s: string, c: string, n: string) => void } } } } } }).google;
                    const res = await new Promise<{ ok?: boolean; error?: string } | null>((resolve) => {
                      g?.script?.run?.withSuccessHandler(resolve).withFailureHandler(() => resolve({ ok: false })).changeOwnPassword?.(sessionId || '', currPwd, newPwd);
                    });
                    if (res?.ok) {
                      addToast(ui.accountSecurity.changePasswordSuccess, 'success');
                      setCurrPwd(''); setNewPwd(''); setConfirmNewPwd('');
                    } else {
                      addToast(res?.error || ui.loginPage.invalidCredentials, 'error');
                    }
                  } finally {
                    setIsChangingPwd(false);
                  }
                }}
                className="inline-flex w-fit items-center gap-2 rounded-lg bg-blue-800 px-4 py-2 text-sm font-medium text-white hover:bg-blue-900 disabled:opacity-60"
              >
                <span>{isChangingPwd ? ui.loading.saving : ui.accountSecurity.changePasswordButton}</span>
              </button>
            </div>
          </div>

          {currentUser?.isPrimaryAccount && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-6 shadow-xs">
              <h3 className="text-base font-bold text-slate-900">{ui.accountSecurity.transferOwnershipTitle}</h3>
              <p className="mt-1 text-xs text-slate-600">{ui.accountSecurity.transferOwnershipDesc}</p>
              <div className="mt-4 grid max-w-md gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    {ui.accountSecurity.targetAdminLabel}
                  </label>
                  <select
                    value={transferTargetId}
                    onChange={(e) => setTransferTargetId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="">--</option>
                    {users
                      .filter((u) => u.role === 'admin' && u.status === 'active' && u.id !== currentUser.id)
                      .map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.fullName} ({u.username})
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    {ui.accountSecurity.currentPasswordLabel}
                  </label>
                  <input
                    type="password"
                    value={transferPwd}
                    onChange={(e) => setTransferPwd(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <button
                  type="button"
                  disabled={!transferTargetId || !transferPwd || isTransferring}
                  onClick={() => setTransferConfirmOpen(true)}
                  className="inline-flex w-fit items-center gap-2 rounded-lg bg-amber-700 px-4 py-2 text-sm font-medium text-white hover:bg-amber-800 disabled:opacity-60"
                >
                  <span>{ui.accountSecurity.transferButton}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Backup & Cross-Platform Migration Tab */}
      {activeTab === 'backup' && currentUser.role === 'admin' && (
        <div className="space-y-6">
          {!isGasEnvironment() && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800">
              {ui.systemBackup.gasOnlyNotice}
            </div>
          )}

          {/* Full-System Snapshot */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
            <h3 className="text-base font-bold text-slate-900">
              {ui.systemBackup.snapshotTitle}
            </h3>
            <p className="mt-1 text-xs text-slate-600">{ui.systemBackup.snapshotDesc}</p>

            <div className="mt-4 flex flex-wrap items-end gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  {ui.systemBackup.retentionLabel}
                </label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={retentionCount}
                  onChange={(e) => setRetentionCount(Math.max(1, Number(e.target.value) || 5))}
                  className="mt-1 w-28 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <button
                type="button"
                disabled={isBackingUp || !isGasEnvironment()}
                onClick={async () => {
                  if (!isGasEnvironment() || isBackingUp) return;
                  setIsBackingUp(true);
                  setBackupProgress({ copied: 0, total: 0, status: 'in_progress' });
                  try {
                    type BackupStepRes = {
                      ok?: boolean;
                      status?: 'in_progress' | 'verified' | 'partial';
                      backupId?: string;
                      copiedCount?: number;
                      totalCount?: number;
                      cursor?: number;
                    } | null;
                    const g = (
                      globalThis as {
                        google?: {
                          script?: {
                            run?: {
                              withSuccessHandler: (cb: (res: BackupStepRes) => void) => {
                                withFailureHandler: (cb: () => void) => {
                                  startFullSystemBackup?: (sid: string, ret: number) => void;
                                  continueBackup?: (sid: string, bid: string, cur: number) => void;
                                };
                              };
                            };
                          };
                        };
                      }
                    ).google;

                    let stepRes = await new Promise<BackupStepRes>((resolve) => {
                      g?.script?.run
                        ?.withSuccessHandler(resolve)
                        .withFailureHandler(() => resolve(null))
                        .startFullSystemBackup?.(sessionId || '', retentionCount);
                    });

                    while (stepRes?.ok && stepRes.status === 'in_progress' && stepRes.backupId) {
                      setBackupProgress({
                        copied: stepRes.copiedCount ?? 0,
                        total: stepRes.totalCount ?? 0,
                        status: 'in_progress',
                      });
                      const bid = stepRes.backupId;
                      const cur = stepRes.cursor ?? 0;
                      stepRes = await new Promise<BackupStepRes>((resolve) => {
                        g?.script?.run
                          ?.withSuccessHandler(resolve)
                          .withFailureHandler(() => resolve(null))
                          .continueBackup?.(sessionId || '', bid, cur);
                      });
                    }

                    if (stepRes?.ok) {
                      setBackupProgress({
                        copied: stepRes.copiedCount ?? 0,
                        total: stepRes.totalCount ?? 0,
                        status: stepRes.status || 'verified',
                      });
                      addToast(
                        stepRes.status === 'partial'
                          ? ui.systemBackup.backupPartialToast
                          : ui.systemBackup.backupSuccessToast,
                        stepRes.status === 'partial' ? 'warning' : 'success'
                      );
                      loadBackupHistory();
                    } else {
                      addToast(ui.systemBackup.backupFailedToast, 'error');
                    }
                  } finally {
                    setIsBackingUp(false);
                  }
                }}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-800 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-900 disabled:opacity-60"
              >
                <AppIcon
                  name={isBackingUp ? 'refresh' : 'download'}
                  className={`h-4 w-4 ${isBackingUp ? 'animate-spin' : ''}`}
                />
                <span>
                  {isBackingUp
                    ? ui.systemBackup.backingUpButton
                    : ui.systemBackup.startBackupButton}
                </span>
              </button>
            </div>

            {backupProgress && (
              <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div className="flex items-center justify-between text-xs font-medium text-slate-700">
                  <span>{ui.systemBackup.progressLabel}</span>
                  <span>
                    {backupProgress.copied} / {backupProgress.total} (
                    {backupProgress.total > 0
                      ? Math.round((backupProgress.copied / backupProgress.total) * 100)
                      : 100}
                    %)
                  </span>
                </div>
                <div
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={
                    backupProgress.total > 0
                      ? Math.round((backupProgress.copied / backupProgress.total) * 100)
                      : 100
                  }
                  className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-200"
                >
                  <div
                    className={`h-full transition-all duration-300 ${
                      backupProgress.status === 'partial' ? 'bg-amber-500' : 'bg-blue-700'
                    }`}
                    style={{
                      width: `${
                        backupProgress.total > 0
                          ? Math.round((backupProgress.copied / backupProgress.total) * 100)
                          : 100
                      }%`,
                    }}
                  />
                </div>
              </div>
            )}

            <div className="mt-6 border-t border-slate-200 pt-4">
              <h4 className="text-sm font-semibold text-slate-900">
                {ui.systemBackup.historyTitle}
              </h4>
              {backupHistory.length === 0 ? (
                <p className="mt-2 text-xs text-slate-500">{ui.systemBackup.noBackups}</p>
              ) : (
                <ul className="mt-3 divide-y divide-slate-200 rounded-lg border border-slate-200">
                  {backupHistory.map((b) => (
                    <li
                      key={b.id}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-slate-900">{b.name}</p>
                        <p className="text-slate-500">
                          {b.createdAt} • {b.fileCount} files
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-semibold ${
                            b.status === 'verified'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {b.status === 'verified'
                            ? ui.systemBackup.statusVerified
                            : ui.systemBackup.statusPartial}
                        </span>
                        {b.url && (
                          <a
                            href={b.url}
                            target="_blank"
                            rel="noreferrer"
                            className="rounded-lg border border-slate-300 px-2.5 py-1 font-medium text-blue-800 hover:bg-slate-50"
                          >
                            {ui.systemBackup.openDriveFolder}
                          </a>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Cross-Platform Portable Export */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
            <h3 className="text-base font-bold text-slate-900">
              {ui.systemBackup.migrationTitle}
            </h3>
            <p className="mt-1 text-xs text-slate-600">{ui.systemBackup.migrationDesc}</p>
            <button
              type="button"
              disabled={isExportingPortable || !isGasEnvironment()}
              onClick={async () => {
                if (!isGasEnvironment() || isExportingPortable) return;
                setIsExportingPortable(true);
                try {
                  const g = (
                    globalThis as {
                      google?: {
                        script?: {
                          run?: {
                            withSuccessHandler: (
                              cb: (res: { ok?: boolean; bundle?: unknown } | null) => void
                            ) => {
                              withFailureHandler: (cb: () => void) => {
                                exportPortableMigrationBundle?: (sid: string) => void;
                              };
                            };
                          };
                        };
                      };
                    }
                  ).google;
                  const res = await new Promise<{ ok?: boolean; bundle?: unknown } | null>(
                    (resolve) => {
                      g?.script?.run
                        ?.withSuccessHandler(resolve)
                        .withFailureHandler(() => resolve(null))
                        .exportPortableMigrationBundle?.(sessionId || '');
                    }
                  );
                  if (res?.ok && res.bundle) {
                    const blob = new Blob([JSON.stringify(res.bundle, null, 2)], {
                      type: 'application/json;charset=utf-8',
                    });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `cgms-portable-migration-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                    URL.revokeObjectURL(url);
                    addToast(ui.systemBackup.exportPortableSuccess, 'success');
                  } else {
                    addToast(ui.systemBackup.exportPortableFailed, 'error');
                  }
                } finally {
                  setIsExportingPortable(false);
                }
              }}
              className="mt-4 inline-flex items-center gap-2 rounded-lg border border-blue-800 bg-white px-4 py-2 text-sm font-semibold text-blue-800 hover:bg-blue-50 disabled:opacity-60"
            >
              <AppIcon
                name={isExportingPortable ? 'refresh' : 'fileText'}
                className={`h-4 w-4 ${isExportingPortable ? 'animate-spin' : ''}`}
              />
              <span>
                {isExportingPortable
                  ? ui.systemBackup.exportingPortableButton
                  : ui.systemBackup.exportPortableButton}
              </span>
            </button>

            <button
              type="button"
              disabled={isPurgingRetention || !isGasEnvironment()}
              onClick={async () => {
                if (!isGasEnvironment() || isPurgingRetention) return;
                setIsPurgingRetention(true);
                try {
                  const g = (
                    globalThis as {
                      google?: {
                        script?: {
                          run?: {
                            withSuccessHandler: (cb: (res: { ok?: boolean; purgedCount?: number } | null) => void) => {
                              withFailureHandler: (cb: () => void) => {
                                purgeExpiredSecurityRecords?: (sid: string) => void;
                              };
                            };
                          };
                        };
                      };
                    }
                  ).google;
                  const res = await new Promise<{ ok?: boolean; purgedCount?: number } | null>((resolve) => {
                    g?.script?.run
                      ?.withSuccessHandler(resolve)
                      .withFailureHandler(() => resolve(null))
                      .purgeExpiredSecurityRecords?.(sessionId || '');
                  });
                  if (res?.ok) {
                    addToast(
                      `${ui.systemBackup.retentionPurgeSuccess} (${res.purgedCount ?? 0})`,
                      'success'
                    );
                  } else {
                    addToast(ui.common.labels.errorDescription, 'error');
                  }
                } finally {
                  setIsPurgingRetention(false);
                }
              }}
              className="mt-4 ms-3 inline-flex items-center gap-2 rounded-lg border border-amber-700 bg-white px-4 py-2 text-sm font-semibold text-amber-800 hover:bg-amber-50 disabled:opacity-60"
            >
              <AppIcon
                name={isPurgingRetention ? 'refresh' : 'trash'}
                className={`h-4 w-4 ${isPurgingRetention ? 'animate-spin' : ''}`}
              />
              <span>{ui.systemBackup.retentionPurgeButton}</span>
            </button>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={transferConfirmOpen}
        variant="danger"
        title={ui.accountSecurity.transferConfirmTitle}
        message={ui.accountSecurity.transferConfirmMessage}
        isLoading={isTransferring}
        onConfirm={async () => {
          setIsTransferring(true);
          try {
            const g = (globalThis as { google?: { script?: { run?: { withSuccessHandler: (cb: (r: { ok?: boolean; error?: string; users?: typeof users } | null) => void) => { withFailureHandler: (cb: () => void) => { transferPrimaryOwnership?: (s: string, t: string, p: string) => void } } } } } }).google;
            const res = await new Promise<{ ok?: boolean; error?: string; users?: typeof users } | null>((resolve) => {
              g?.script?.run?.withSuccessHandler(resolve).withFailureHandler(() => resolve({ ok: false })).transferPrimaryOwnership?.(sessionId || '', transferTargetId, transferPwd);
            });
            if (res?.ok) {
              if (res.users) hydrateFromServer({ users: res.users });
              addToast(ui.accountSecurity.transferSuccess, 'success');
              setTransferConfirmOpen(false);
              setTransferTargetId('');
              setTransferPwd('');
            } else {
              addToast(res?.error || ui.loginPage.invalidCredentials, 'error');
            }
          } finally {
            setIsTransferring(false);
          }
        }}
        onCancel={() => { if (!isTransferring) setTransferConfirmOpen(false); }}
      />

      <ConfirmDialog
        isOpen={Boolean(pendingDelete)}
        variant="danger"
        title={ui.common.confirmDialog.deleteTitle}
        message={ui.common.confirmDialog.deleteMessage}
        onConfirm={() => {
          if (pendingDelete?.type === 'news') {
            deleteNews(pendingDelete.id, actor);
          } else if (pendingDelete?.type === 'faq') {
            deleteFaq(pendingDelete.id, actor);
          }
          setPendingDelete(null);
        }}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
