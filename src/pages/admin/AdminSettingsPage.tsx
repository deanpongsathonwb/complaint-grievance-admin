import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { UI } from '../../constants';
import { useAppStore } from '../../stores/app.store';
import { useUiStore } from '../../stores/ui.store';
import {
  settingsFormSchema,
  type SettingsFormValues,
} from '../../validations/forms/schemas';

export function AdminSettingsPage() {
  const settings = useAppStore((state) => state.settings);
  const updateSettings = useAppStore((state) => state.updateSettings);
  const resetToSeedData = useAppStore((state) => state.resetToSeedData);
  const showToast = useUiStore((state) => state.showToast);
  const [isSaving, setIsSaving] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<SettingsFormValues>({
    resolver: zodResolver(settingsFormSchema) as Resolver<SettingsFormValues>,
    defaultValues: settings,
  });

  useEffect(() => {
    reset(settings);
  }, [settings, reset]);

  const onSubmit = async (values: SettingsFormValues) => {
    setIsSaving(true);
    try {
      await updateSettings(values);
      showToast(UI.adminSettings.saveSuccess, 'success');
    } catch {
      showToast(UI.errors.boundaryMessage, 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleResetSeed = async () => {
    setIsResetting(true);
    try {
      await resetToSeedData();
      showToast(UI.adminSettings.resetSuccess, 'info');
    } catch {
      showToast(UI.errors.boundaryMessage, 'error');
    } finally {
      setIsResetting(false);
    }
  };

  return (
    <Card className="max-w-3xl p-6">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
        <div className="grid grid-cols-2 gap-4">
          <div className="col-span-2">
            <label className="block text-sm font-medium text-slate-700 mb-1">
              {UI.adminSettings.systemOwnerLabel}
            </label>
            <input
              type="text"
              {...register('systemOwner')}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
            {errors.systemOwner && (
              <p className="mt-1 text-xs text-red-600">
                {errors.systemOwner.message}
              </p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              {UI.adminSettings.academicYearLabel}
            </label>
            <input
              type="text"
              {...register('academicYear')}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
            {errors.academicYear && (
              <p className="mt-1 text-xs text-red-600">
                {errors.academicYear.message}
              </p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              {UI.adminSettings.semesterLabel}
            </label>
            <input
              type="text"
              {...register('semester')}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
            {errors.semester && (
              <p className="mt-1 text-xs text-red-600">
                {errors.semester.message}
              </p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              {UI.adminSettings.schoolStartTimeLabel}
            </label>
            <input
              type="time"
              {...register('schoolStartTime')}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
            {errors.schoolStartTime && (
              <p className="mt-1 text-xs text-red-600">
                {errors.schoolStartTime.message}
              </p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              {UI.adminSettings.lateThresholdMinutesLabel}
            </label>
            <input
              type="number"
              {...register('lateThresholdMinutes')}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
            {errors.lateThresholdMinutes && (
              <p className="mt-1 text-xs text-red-600">
                {errors.lateThresholdMinutes.message}
              </p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              {UI.adminSettings.maxEvidenceFileSizeMbLabel}
            </label>
            <input
              type="number"
              {...register('maxEvidenceFileSizeMb')}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
            {errors.maxEvidenceFileSizeMb && (
              <p className="mt-1 text-xs text-red-600">
                {errors.maxEvidenceFileSizeMb.message}
              </p>
            )}
          </div>
        </div>

        <div className="space-y-3 border-t border-slate-200 pt-4">
          <label className="flex items-center gap-3 text-sm text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              {...register('requireEvidenceForLeave')}
              className="h-4 w-4 rounded border-slate-300 text-blue-700"
            />
            <span>{UI.adminSettings.requireEvidenceForLeaveLabel}</span>
          </label>

          <label className="flex items-center gap-3 text-sm text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              {...register('allowRetroactiveCheckIn')}
              className="h-4 w-4 rounded border-slate-300 text-blue-700"
            />
            <span>{UI.adminSettings.allowRetroactiveCheckInLabel}</span>
          </label>
        </div>

        <div className="flex items-center justify-between border-t border-slate-200 pt-4">
          <Button
            variant="secondary"
            isLoading={isResetting}
            loadingText={UI.loading.resettingData}
            disabled={isSaving}
            onClick={handleResetSeed}
          >
            {UI.adminSettings.resetSeedButton}
          </Button>
          <Button
            type="submit"
            isLoading={isSaving}
            loadingText={UI.loading.savingSettings}
            disabled={isResetting}
          >
            {UI.adminSettings.saveButton}
          </Button>
        </div>
      </form>
    </Card>
  );
}
