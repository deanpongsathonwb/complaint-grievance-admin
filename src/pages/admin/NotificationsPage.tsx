import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ROUTES } from '../../constants/routes';
import ui from '../../constants/ui.json';
import { useAppStore } from '../../stores/app.store';
import { useAuthStore } from '../../stores/auth.store';
import { useUiStore } from '../../stores/ui.store';
import { formatThaiDateTime } from '../../utils/date';
import { segmentThaiText } from '../../utils/textWrap';
import { AppIcon } from '../../components/common/AppIcon';
import { ConfirmDialog } from '../../components/dialogs/ConfirmDialog';
import { EmptyState } from '../../components/feedback/EmptyState';

type FilterTab = 'all' | 'unread';

export default function NotificationsPage() {
  const navigate = useNavigate();
  const currentUser = useAuthStore((s) => s.currentUser);
  const notifications = useAppStore((s) => s.notifications);
  const markNotificationRead = useAppStore((s) => s.markNotificationRead);
  const markNotificationUnread = useAppStore((s) => s.markNotificationUnread);
  const markAllNotificationsRead = useAppStore((s) => s.markAllNotificationsRead);
  const dismissNotification = useAppStore((s) => s.dismissNotification);
  const clearAllNotifications = useAppStore((s) => s.clearAllNotifications);
  const addToast = useUiStore((s) => s.addToast);

  const [tab, setTab] = useState<FilterTab>('all');
  const [search, setSearch] = useState('');
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);

  const userNotifications = useMemo(() => {
    if (!currentUser) return [];
    const q = search.trim().toLowerCase();
    return notifications
      .filter((n) => {
        if (n.recipientUserId !== currentUser.id) return false;
        if (tab === 'unread' && n.isRead) return false;
        if (q) {
          return (
            n.title.toLowerCase().includes(q) ||
            n.message.toLowerCase().includes(q) ||
            n.trackingNumber.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [notifications, currentUser, tab, search]);

  if (!currentUser) return null;

  const unreadTotal = notifications.filter(
    (n) => n.recipientUserId === currentUser.id && !n.isRead
  ).length;
  const totalCount = notifications.filter((n) => n.recipientUserId === currentUser.id).length;

  const handleClearAll = () => {
    clearAllNotifications(currentUser.id);
    setClearConfirmOpen(false);
    addToast(ui.adminLayout.clearedToast, 'success');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div role="tablist" aria-label={ui.adminNav.notifications} className="flex gap-2">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'all'}
            onClick={() => setTab('all')}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              tab === 'all'
                ? 'bg-blue-800 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {ui.adminLayout.allTab} ({totalCount})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'unread'}
            onClick={() => setTab('unread')}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              tab === 'unread'
                ? 'bg-blue-800 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {ui.adminLayout.unreadTab} ({unreadTotal})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            autoComplete="off"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={ui.common.labels.searchPlaceholder}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          />
          {unreadTotal > 0 && (
            <button
              type="button"
              onClick={() => markAllNotificationsRead(currentUser.id)}
              className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-800 hover:bg-blue-100"
            >
              {ui.common.actions.markAllRead}
            </button>
          )}
          {totalCount > 0 && (
            <button
              type="button"
              onClick={() => setClearConfirmOpen(true)}
              className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
            >
              {ui.common.actions.clearAllNotifications}
            </button>
          )}
        </div>
      </div>

      {userNotifications.length === 0 ? (
        <EmptyState
          title={
            tab === 'unread'
              ? ui.adminLayout.noUnreadNotifications
              : ui.adminLayout.noNotifications
          }
        />
      ) : (
        <ul className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          {userNotifications.map((n) => (
            <li
              key={n.id}
              className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 transition-colors ${
                n.isRead ? 'bg-white' : 'bg-blue-50/50'
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  if (!n.isRead) markNotificationRead(n.id);
                  navigate(n.complaintId ? `/admin/complaints/${n.complaintId}` : ROUTES.ADMIN.USERS);
                }}
                className="min-w-0 flex-1 text-left"
              >
                <div className="flex items-center gap-2">
                  {!n.isRead && <span className="h-2 w-2 shrink-0 rounded-full bg-blue-700" />}
                  <span className="text-xs font-bold text-blue-800">{n.title}</span>
                  <span className="text-xs text-slate-600">{formatThaiDateTime(n.createdAt)}</span>
                </div>
                <p className="mt-1 text-sm leading-snug text-slate-800">
                  {segmentThaiText(n.message)}
                </p>
              </button>

              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    n.isRead ? markNotificationUnread(n.id) : markNotificationRead(n.id)
                  }
                  aria-label={
                    n.isRead ? ui.common.actions.markUnread : ui.common.actions.markRead
                  }
                  title={n.isRead ? ui.common.actions.markUnread : ui.common.actions.markRead}
                  className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100"
                >
                  <AppIcon name={n.isRead ? 'alertCircle' : 'check'} className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => dismissNotification(n.id)}
                  aria-label={ui.common.actions.dismissNotification}
                  title={ui.common.actions.dismissNotification}
                  className="rounded-lg border border-slate-200 p-2 text-rose-600 hover:bg-rose-50"
                >
                  <AppIcon name="trash" className="h-4 w-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        isOpen={clearConfirmOpen}
        variant="danger"
        title={ui.adminLayout.clearAllConfirmTitle}
        message={ui.adminLayout.clearAllConfirmMessage}
        onConfirm={handleClearAll}
        onCancel={() => setClearConfirmOpen(false)}
      />
    </div>
  );
}
