import ui from '../../constants/ui.json';
import { useAppStore } from '../../stores/app.store';
import { AppIcon } from '../../components/common/AppIcon';

export default function AboutPage() {
  const settings = useAppStore((s) => s.settings);

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-10">
        <div className="flex items-center gap-3 text-blue-800">
          <AppIcon name="info" className="h-6 w-6 shrink-0" />
          <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">{ui.aboutPage.title}</h1>
        </div>
        <p className="mt-3 text-base text-slate-600">{ui.aboutPage.subtitle}</p>

        <div className="mt-8 space-y-8">
          <section>
            <h2 className="text-lg font-semibold text-slate-900">{ui.aboutPage.objectivesTitle}</h2>
            <ul className="mt-3 space-y-2.5">
              {ui.aboutPage.objectives.map((obj, idx) => (
                <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-700">
                  <AppIcon name="checkCircle" className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <span>{obj}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-xl border border-blue-100 bg-blue-50/60 p-5">
            <h2 className="text-lg font-semibold text-slate-900">{ui.aboutPage.standardsTitle}</h2>
            <p className="mt-2 text-sm text-slate-700">
              {ui.aboutPage.standardsPrefix}{' '}
              <span className="font-bold text-blue-900">
                {settings.slaDefaultDays} {ui.common.labels.daysUnit}
              </span>
            </p>
            <p className="mt-2 text-sm text-slate-600">{settings.submissionGuidelines}</p>
          </section>

          <section className="rounded-xl border border-slate-200 bg-slate-50 p-5">
            <h2 className="text-lg font-semibold text-slate-900">{ui.aboutPage.privacyTitle}</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-700">
              {settings.privacyPolicyText}
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
