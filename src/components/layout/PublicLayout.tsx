import { useRef, useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { ROUTES } from '../../constants/routes';
import ui from '../../constants/ui.json';
import { getLogoDataUri } from '../../utils/logo';
import { isGasEnvironment } from '../../utils/runtimeEnv';
import { useScrollToTopOnNavigate } from '../../hooks/useScrollToTopOnNavigate';
import { useAppStore } from '../../stores/app.store';
import { segmentThaiText } from '../../utils/textWrap';
import { AppIcon } from '../common/AppIcon';

const PUBLIC_MENU = [
  { to: ROUTES.PUBLIC.HOME, label: ui.publicNav.home, end: true },
  { to: ROUTES.PUBLIC.ABOUT, label: ui.publicNav.about, end: false },
  { to: ROUTES.PUBLIC.SUBMIT, label: ui.publicNav.submit, end: false },
  { to: ROUTES.PUBLIC.TRACK, label: ui.publicNav.track, end: false },
  { to: ROUTES.PUBLIC.FAQ, label: ui.publicNav.faq, end: false },
  { to: ROUTES.PUBLIC.NEWS, label: ui.publicNav.news, end: false },
  { to: ROUTES.PUBLIC.CONTACT, label: ui.publicNav.contact, end: false },
] as const;

export function PublicLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const mainRef = useRef<HTMLElement>(null);
  const settings = useAppStore((s) => s.settings);
  useScrollToTopOnNavigate(mainRef);

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-blue-900 focus:px-4 focus:py-2 focus:text-white"
      >
        {ui.system.skipToContent}
      </a>

      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <Link to={ROUTES.PUBLIC.HOME} className="flex min-w-0 items-center gap-3">
            <img
              src={getLogoDataUri()}
              alt={ui.system.logoAlt}
              className="h-10 w-10 shrink-0 rounded-lg"
            />
            <div className="min-w-0">
              <p className="text-balance text-sm font-bold leading-snug text-blue-950 sm:text-base">
                {segmentThaiText(ui.system.name)}
              </p>
              <p className="text-xs leading-snug text-slate-600">
                {segmentThaiText(settings.systemOwner)}
              </p>
            </div>
          </Link>

          <nav className="hidden items-center gap-1 xl:flex" aria-label={ui.publicNav.home}>
            {PUBLIC_MENU.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors ${
                    isActive
                      ? 'bg-blue-50 text-blue-800'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            {!isGasEnvironment() && (
              <Link
                to={ROUTES.ADMIN.LOGIN}
                className="hidden items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 whitespace-nowrap hover:bg-slate-50 sm:inline-flex"
              >
                <AppIcon name="lock" className="h-3.5 w-3.5 text-slate-500" />
                <span>{ui.system.staffLoginLabel}</span>
              </Link>
            )}
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label={ui.adminLayout.sidebarCollapse}
              className="inline-flex items-center justify-center rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-100 xl:hidden"
            >
              <AppIcon name={mobileOpen ? 'x' : 'menu'} className="h-5 w-5" />
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-3 xl:hidden">
            <nav className="flex flex-col gap-1">
              {PUBLIC_MENU.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `rounded-lg px-3 py-2 text-sm font-medium ${
                      isActive
                        ? 'bg-blue-50 text-blue-800'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
              {!isGasEnvironment() && (
                <Link
                  to={ROUTES.ADMIN.LOGIN}
                  onClick={() => setMobileOpen(false)}
                  className="mt-2 inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700"
                >
                  <AppIcon name="lock" className="h-4 w-4" />
                  <span>{ui.system.staffLoginLabel}</span>
                </Link>
              )}
            </nav>
          </div>
        )}
      </header>

      <main id="main-content" ref={mainRef} className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-slate-200 bg-slate-900 text-slate-300">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="grid gap-8 md:grid-cols-3">
            <div className="flex items-start gap-3">
              <img
                src={getLogoDataUri()}
                alt={ui.system.logoAlt}
                className="h-10 w-10 shrink-0 rounded-lg"
              />
              <div>
                <p className="font-semibold text-white">{ui.system.name}</p>
                <p className="mt-1 text-xs text-slate-400">{settings.systemOwner}</p>
                <p className="mt-2 text-xs leading-relaxed text-slate-400">
                  {ui.system.shortDescription}
                </p>
              </div>
            </div>

            <div className="space-y-2 text-sm">
              <p className="font-semibold text-white">{ui.contactPage.title}</p>
              <p className="flex items-start gap-2 text-xs text-slate-400">
                <AppIcon name="mapPin" className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{settings.organizationAddress}</span>
              </p>
              <p className="flex items-center gap-2 text-xs text-slate-400">
                <AppIcon name="phone" className="h-4 w-4 shrink-0" />
                <span>
                  {settings.contactPhone} ({ui.contactPage.hotlineLabel}: {settings.contactHotline})
                </span>
              </p>
              <p className="flex items-center gap-2 text-xs text-slate-400">
                <AppIcon name="mail" className="h-4 w-4 shrink-0" />
                <span>{settings.contactEmail}</span>
              </p>
            </div>

            <div className="space-y-2 text-sm">
              <p className="font-semibold text-white">{ui.publicNav.submit}</p>
              <div className="flex flex-col gap-1.5 text-xs">
                <Link to={ROUTES.PUBLIC.SUBMIT} className="text-slate-300 hover:text-white">
                  {ui.publicNav.submit}
                </Link>
                <Link to={ROUTES.PUBLIC.TRACK} className="text-slate-300 hover:text-white">
                  {ui.publicNav.track}
                </Link>
                <Link to={ROUTES.PUBLIC.FAQ} className="text-slate-300 hover:text-white">
                  {ui.publicNav.faq}
                </Link>
                {!isGasEnvironment() && (
                  <Link to={ROUTES.ADMIN.LOGIN} className="text-slate-300 hover:text-white">
                    {ui.system.staffLoginLabel}
                  </Link>
                )}
              </div>
            </div>
          </div>

          <div className="mt-8 border-t border-slate-800 pt-6 text-center text-xs text-slate-400">
            {ui.system.copyrightPrefix} {new Date().getFullYear() + 543} {settings.systemOwner}{' '}
            {ui.system.copyrightSuffix}
          </div>
        </div>
      </footer>
    </div>
  );
}
