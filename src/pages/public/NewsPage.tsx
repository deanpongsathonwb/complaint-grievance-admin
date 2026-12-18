import { useState } from 'react';
import ui from '../../constants/ui.json';
import { useAppStore } from '../../stores/app.store';
import type { NewsRecord } from '../../types/common.types';
import { formatThaiDate } from '../../utils/date';
import { resolveImageById } from '../../utils/images';
import { AppIcon } from '../../components/common/AppIcon';
import { Modal } from '../../components/dialogs/Modal';
import { EmptyState } from '../../components/feedback/EmptyState';

export default function NewsPage() {
  const news = useAppStore((s) => s.news)
    .filter((n) => n.isPublished)
    .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());
  const [selectedNews, setSelectedNews] = useState<NewsRecord | null>(null);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">{ui.newsPage.title}</h1>
        <p className="mt-2 text-sm text-slate-600">{ui.newsPage.subtitle}</p>
      </div>

      {news.length === 0 ? (
        <div className="mt-8">
          <EmptyState />
        </div>
      ) : (
        <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {news.map((item) => {
            const img = resolveImageById(item.imageId);
            return (
              <article
                key={item.id}
                className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs"
              >
                {img && (
                  <img
                    src={img.url}
                    alt={img.alt || item.title}
                    className="h-48 w-full object-cover"
                    loading="lazy"
                  />
                )}
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="rounded-md bg-blue-50 px-2 py-0.5 font-medium text-blue-800">
                      {item.category}
                    </span>
                    <time>
                      {ui.newsPage.publishedPrefix} {formatThaiDate(item.publishedAt)}
                    </time>
                  </div>
                  <h2 className="mt-3 text-base font-semibold text-slate-900">{item.title}</h2>
                  <p className="mt-2 flex-1 text-sm text-slate-600">{item.summary}</p>
                  <button
                    type="button"
                    onClick={() => setSelectedNews(item)}
                    className="mt-4 inline-flex items-center gap-1 self-start text-sm font-medium text-blue-700 hover:underline"
                  >
                    <span>{ui.newsPage.readMore}</span>
                    <AppIcon name="chevronRight" className="h-4 w-4" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Modal isOpen={Boolean(selectedNews)} maxWidthClass="max-w-2xl" onClose={() => setSelectedNews(null)}>
        {selectedNews && (
          <>
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="rounded-md bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-800">
                  {selectedNews.category}
                </span>
                <h2 className="mt-2 text-xl font-bold text-slate-900">{selectedNews.title}</h2>
                <p className="mt-1 text-xs text-slate-500">
                  {ui.newsPage.publishedPrefix} {formatThaiDate(selectedNews.publishedAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedNews(null)}
                aria-label={ui.common.actions.close}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <AppIcon name="x" className="h-5 w-5" />
              </button>
            </div>
            {(() => {
              const img = resolveImageById(selectedNews.imageId);
              return img ? (
                <img
                  src={img.url}
                  alt={img.alt || selectedNews.title}
                  className="mt-4 h-64 w-full rounded-xl object-cover"
                />
              ) : null;
            })()}
            <p className="mt-5 whitespace-pre-line text-sm leading-relaxed text-slate-700">
              {selectedNews.content}
            </p>
            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedNews(null)}
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
              >
                {ui.common.actions.close}
              </button>
            </div>
          </>
        )}
      </Modal>
    </div>
  );
}
