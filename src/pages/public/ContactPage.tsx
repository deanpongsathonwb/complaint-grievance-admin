import ui from '../../constants/ui.json';
import { useAppStore } from '../../stores/app.store';
import { AppIcon } from '../../components/common/AppIcon';

export default function ContactPage() {
  const settings = useAppStore((s) => s.settings);
  const departments = useAppStore((s) => s.departments).filter((d) => d.isActive);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">{ui.contactPage.title}</h1>
        <p className="mt-2 text-sm text-slate-600">{ui.contactPage.subtitle}</p>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-1">
          <h2 className="text-lg font-bold text-slate-900">{settings.systemOwner}</h2>
          <dl className="mt-5 space-y-4 text-sm">
            <div>
              <dt className="flex items-center gap-2 font-semibold text-slate-700">
                <AppIcon name="mapPin" className="h-4 w-4 text-blue-700" />
                <span>{ui.contactPage.addressLabel}</span>
              </dt>
              <dd className="mt-1 text-slate-600">{settings.organizationAddress}</dd>
            </div>
            <div>
              <dt className="flex items-center gap-2 font-semibold text-slate-700">
                <AppIcon name="phone" className="h-4 w-4 text-blue-700" />
                <span>{ui.contactPage.phoneLabel}</span>
              </dt>
              <dd className="mt-1 text-slate-600">
                {settings.contactPhone} ({ui.contactPage.hotlineLabel}: {settings.contactHotline})
              </dd>
            </div>
            <div>
              <dt className="flex items-center gap-2 font-semibold text-slate-700">
                <AppIcon name="mail" className="h-4 w-4 text-blue-700" />
                <span>{ui.contactPage.emailLabel}</span>
              </dt>
              <dd className="mt-1 text-slate-600">{settings.contactEmail}</dd>
            </div>
            <div>
              <dt className="flex items-center gap-2 font-semibold text-slate-700">
                <AppIcon name="clock" className="h-4 w-4 text-blue-700" />
                <span>{ui.contactPage.hoursLabel}</span>
              </dt>
              <dd className="mt-1 text-slate-600">{settings.officeHours}</dd>
            </div>
          </dl>
        </div>

        <div className="lg:col-span-2">
          <h2 className="text-lg font-bold text-slate-900">{ui.contactPage.departmentsTitle}</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {departments.map((dept) => (
              <div
                key={dept.id}
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <p className="text-xs font-semibold text-blue-700">{dept.code}</p>
                <h3 className="mt-1 text-base font-semibold text-slate-900">{dept.name}</h3>
                <p className="mt-1 text-xs text-slate-600">{dept.description}</p>
                <div className="mt-3 space-y-1 border-t border-slate-100 pt-3 text-xs text-slate-700">
                  <p className="flex items-center gap-2">
                    <AppIcon name="phone" className="h-3.5 w-3.5 text-slate-400" />
                    <span>{dept.phone}</span>
                  </p>
                  <p className="flex items-center gap-2">
                    <AppIcon name="mail" className="h-3.5 w-3.5 text-slate-400" />
                    <span>{dept.email}</span>
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
