import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { IconName } from '../../constants/icons';
import { ROUTES } from '../../constants/routes';
import ui from '../../constants/ui.json';
import { useAppStore } from '../../stores/app.store';
import { formatThaiDate } from '../../utils/date';
import { getBannerImages, resolveImageById } from '../../utils/images';
import { segmentThaiText } from '../../utils/textWrap';
import { AppIcon } from '../../components/common/AppIcon';

export default function HomePage() {
  const categories = useAppStore((s) => s.categories).filter((c) => c.isActive);
  const news = useAppStore((s) => s.news)
    .filter((n) => n.isPublished)
    .slice(0, 3);
  const faqs = useAppStore((s) => s.faqs)
    .filter((f) => f.isActive)
    .sort((a, b) => a.order - b.order)
    .slice(0, 4);
  const settings = useAppStore((s) => s.settings);
  const [openFaqId, setOpenFaqId] = useState<string | null>(faqs[0]?.id ?? null);

  const heroBanner = getBannerImages()[0];

  return (
    <div>
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-blue-950 text-white">
        {heroBanner && (
          <img
            src={heroBanner.url}
            alt={heroBanner.alt}
            className="absolute inset-0 h-full w-full object-cover opacity-20"
          />
        )}
        <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-blue-400/30 bg-blue-900/60 px-3 py-1 text-xs font-medium text-blue-100">
              <AppIcon name="shield" className="h-3.5 w-3.5" />
              <span>{ui.homePage.heroBadge}</span>
            </span>
            <h1 className="mt-4 text-balance text-3xl font-bold leading-snug tracking-tight sm:text-4xl lg:text-5xl">
              {segmentThaiText(ui.system.name)}
            </h1>
            <p className="mt-3 text-sm font-medium text-blue-200 sm:text-base">
              {settings.systemOwner}
            </p>
            <p className="mt-4 text-base leading-relaxed text-slate-200 sm:text-lg">
              {ui.system.shortDescription}
            </p>
            <div className="mt-8 flex flex-wrap gap-4">
              <Link
                to={ROUTES.PUBLIC.SUBMIT}
                className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-6 py-3.5 text-sm font-semibold text-slate-950 shadow-md hover:bg-amber-400"
              >
                <AppIcon name="send" className="h-4 w-4" />
                <span>{ui.homePage.heroPrimaryCta}</span>
              </Link>
              <Link
                to={ROUTES.PUBLIC.TRACK}
                className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-6 py-3.5 text-sm font-semibold text-white backdrop-blur-xs hover:bg-white/20"
              >
                <AppIcon name="search" className="h-4 w-4" />
                <span>{ui.homePage.heroSecondaryCta}</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Step-by-step Guide */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-slate-900">{ui.homePage.stepsTitle}</h2>
          <p className="mt-2 text-sm text-slate-600">{ui.homePage.stepsSubtitle}</p>
        </div>
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {ui.homePage.steps.map((step) => (
            <div
              key={step.stepNumber}
              className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-900 text-base font-bold text-white">
                {step.stepNumber}
              </div>
              <h3 className="mt-4 text-base font-semibold text-slate-900">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{step.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Complaint Categories */}
      <section className="border-y border-slate-200 bg-white py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <h2 className="text-2xl font-bold text-slate-900">{ui.homePage.categoriesTitle}</h2>
            <p className="mt-2 text-sm text-slate-600">{ui.homePage.categoriesSubtitle}</p>
          </div>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                to={`${ROUTES.PUBLIC.SUBMIT}?category=${cat.id}`}
                className="group flex items-start gap-4 rounded-xl border border-slate-200 bg-slate-50/60 p-5 transition-colors hover:border-blue-300 hover:bg-blue-50/40"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-blue-100 text-blue-800">
                  <AppIcon name={(cat.iconKey as IconName) || 'fileText'} className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-blue-700">{cat.typeName}</p>
                  <h3 className="mt-0.5 text-balance text-base font-semibold leading-snug text-slate-900">
                    {segmentThaiText(cat.name)}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {segmentThaiText(cat.description)}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Latest News */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="text-2xl font-bold text-slate-900">{ui.homePage.newsTitle}</h2>
          <Link
            to={ROUTES.PUBLIC.NEWS}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 hover:text-blue-800"
          >
            <span>{ui.homePage.newsViewAll}</span>
            <AppIcon name="arrowRight" className="h-4 w-4" />
          </Link>
        </div>
        <div className="mt-8 grid gap-6 md:grid-cols-3">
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
                    className="h-44 w-full object-cover"
                    loading="lazy"
                  />
                )}
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="rounded-md bg-blue-50 px-2 py-0.5 font-medium text-blue-800">
                      {item.category}
                    </span>
                    <time>{formatThaiDate(item.publishedAt)}</time>
                  </div>
                  <h3 className="mt-3 text-balance text-base font-semibold leading-snug text-slate-900">
                    {segmentThaiText(item.title)}
                  </h3>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-600">
                    {segmentThaiText(item.summary)}
                  </p>
                  <Link
                    to={ROUTES.PUBLIC.NEWS}
                    className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-blue-700 hover:underline"
                  >
                    <span>{ui.newsPage.readMore}</span>
                    <AppIcon name="chevronRight" className="h-4 w-4" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* FAQ & Contact */}
      <section className="border-t border-slate-200 bg-white py-14">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-5 lg:px-8">
          <div className="lg:col-span-3">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-xl font-bold text-slate-900">{ui.homePage.faqTitle}</h2>
              <Link
                to={ROUTES.PUBLIC.FAQ}
                className="text-sm font-semibold text-blue-700 hover:underline"
              >
                {ui.homePage.faqViewAll}
              </Link>
            </div>
            <div className="mt-5 space-y-3">
              {faqs.map((faq) => {
                const isOpen = openFaqId === faq.id;
                return (
                  <div
                    key={faq.id}
                    className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50/50"
                  >
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                      className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left text-sm font-semibold text-slate-900 hover:bg-slate-100/70"
                    >
                      <span>{faq.question}</span>
                      <AppIcon
                        name={isOpen ? 'chevronUp' : 'chevronDown'}
                        className="h-4 w-4 shrink-0 text-slate-500"
                      />
                    </button>
                    {isOpen && (
                      <div className="border-t border-slate-200 bg-white px-4 py-3 text-sm leading-relaxed text-slate-600">
                        {faq.answer}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-2">
            <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-6">
              <h2 className="text-xl font-bold text-slate-900">{ui.homePage.contactTitle}</h2>
              <p className="mt-1 text-sm font-medium text-blue-900">{settings.systemOwner}</p>
              <div className="mt-5 space-y-3 text-sm text-slate-700">
                <p className="flex items-start gap-2.5">
                  <AppIcon name="mapPin" className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
                  <span>{settings.organizationAddress}</span>
                </p>
                <p className="flex items-center gap-2.5">
                  <AppIcon name="phone" className="h-4 w-4 shrink-0 text-blue-700" />
                  <span>
                    {settings.contactPhone} ({ui.contactPage.hotlineLabel}:{' '}
                    {settings.contactHotline})
                  </span>
                </p>
                <p className="flex items-center gap-2.5">
                  <AppIcon name="mail" className="h-4 w-4 shrink-0 text-blue-700" />
                  <span>{settings.contactEmail}</span>
                </p>
                <p className="flex items-start gap-2.5">
                  <AppIcon name="clock" className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
                  <span>{settings.officeHours}</span>
                </p>
              </div>
              <Link
                to={ROUTES.PUBLIC.CONTACT}
                className="mt-6 inline-flex items-center gap-2 rounded-lg bg-blue-800 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-900"
              >
                <span>{ui.publicNav.contact}</span>
                <AppIcon name="arrowRight" className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
