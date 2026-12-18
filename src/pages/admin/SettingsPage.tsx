import { useState } from 'react';
import ui from '../../constants/ui.json';
import { useAppStore } from '../../stores/app.store';
import { useAuthStore } from '../../stores/auth.store';
import { useUiStore } from '../../stores/ui.store';
import type { FaqRecord, NewsRecord, SystemSettings } from '../../types/common.types';
import { getNewsImages } from '../../utils/images';
import { segmentThaiText } from '../../utils/textWrap';
import { AppIcon } from '../../components/common/AppIcon';
import { ConfirmDialog } from '../../components/dialogs/ConfirmDialog';

type SettingsTab = 'general' | 'workflow' | 'news' | 'faq';

export default function SettingsPage() {
  const currentUser = useAuthStore((s) => s.currentUser);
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
        {(Object.keys(ui.managementPages.settings.tabs) as SettingsTab[]).map((tab, index, arr) => (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={activeTab === tab}
            tabIndex={activeTab === tab ? 0 : -1}
            onClick={() => setActiveTab(tab)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight') {
                e.preventDefault();
                const nextTab = arr[(index + 1) % arr.length];
                setActiveTab(nextTab);
              } else if (e.key === 'ArrowLeft') {
                e.preventDefault();
                const prevTab = arr[(index - 1 + arr.length) % arr.length];
                setActiveTab(prevTab);
              }
            }}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
              activeTab === tab
                ? 'bg-blue-800 text-white'
                : 'bg-white text-slate-700 hover:bg-slate-100'
            }`}
          >
            {ui.managementPages.settings.tabs[tab]}
          </button>
        ))}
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
                checked={form.enableEmailNotification}
                onChange={(e) => setForm({ ...form, enableEmailNotification: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300 text-blue-700"
              />
              <span>{ui.managementPages.settings.fields.enableEmailNotification}</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-800">
              <input
                type="checkbox"
                checked={form.enableSmsNotification}
                onChange={(e) => setForm({ ...form, enableSmsNotification: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300 text-blue-700"
              />
              <span>{ui.managementPages.settings.fields.enableSmsNotification}</span>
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
