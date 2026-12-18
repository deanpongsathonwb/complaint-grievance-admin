import { useState } from 'react';
import ui from '../../constants/ui.json';
import { useAppStore } from '../../stores/app.store';
import { AppIcon } from '../../components/common/AppIcon';
import { EmptyState } from '../../components/feedback/EmptyState';

export default function FaqPage() {
  const faqs = useAppStore((s) => s.faqs)
    .filter((f) => f.isActive)
    .sort((a, b) => a.order - b.order);
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState<string | null>(faqs[0]?.id ?? null);

  const filtered = faqs.filter(
    (f) =>
      f.question.toLowerCase().includes(query.trim().toLowerCase()) ||
      f.answer.toLowerCase().includes(query.trim().toLowerCase())
  );

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="text-center">
        <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">{ui.faqPage.title}</h1>
        <p className="mt-2 text-sm text-slate-600">{ui.faqPage.subtitle}</p>
      </div>

      <div className="relative mt-8">
        <AppIcon
          name="search"
          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
        />
        <input
          type="text"
          autoComplete="off"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={ui.faqPage.searchPlaceholder}
          className="w-full rounded-xl border border-slate-300 bg-white py-3 pl-10 pr-4 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
        />
      </div>

      <div className="mt-6 space-y-3">
        {filtered.length === 0 ? (
          <EmptyState />
        ) : (
          filtered.map((faq) => {
            const isOpen = openId === faq.id;
            return (
              <div
                key={faq.id}
                className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs"
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenId(isOpen ? null : faq.id)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold text-slate-900 hover:bg-slate-50"
                >
                  <span>{faq.question}</span>
                  <AppIcon
                    name={isOpen ? 'chevronUp' : 'chevronDown'}
                    className="h-4 w-4 shrink-0 text-slate-500"
                  />
                </button>
                {isOpen && (
                  <div className="border-t border-slate-100 px-5 py-4 text-sm leading-relaxed text-slate-700">
                    {faq.answer}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
