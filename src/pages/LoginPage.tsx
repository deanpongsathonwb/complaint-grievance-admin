import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router';
import { Alert } from '../components/feedback/Alert';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ROUTES, UI } from '../constants';
import { useAppStore } from '../stores/app.store';
import { useAuthStore } from '../stores/auth.store';
import { useUiStore } from '../stores/ui.store';
import type { UserRole } from '../types/domain.types';
import { getSystemLogoUrl } from '../utils/images';
import { loginSchema, type LoginFormValues } from '../validations/forms/schemas';

const ROLE_DEFAULT_ROUTE: Record<UserRole, string> = {
  teacher: ROUTES.TEACHER_ATTENDANCE,
  student: ROUTES.STUDENT_SUMMARY,
  admin: ROUTES.ADMIN_OVERVIEW,
};

export function LoginPage() {
  const login = useAuthStore((state) => state.login);
  const settings = useAppStore((state) => state.settings);
  const showToast = useUiStore((state) => state.showToast);
  const navigate = useNavigate();
  const [authError, setAuthError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      username: '',
      password: '',
    },
  });

  const onSubmit = async (values: LoginFormValues) => {
    setAuthError('');
    setIsSubmitting(true);
    try {
      const user = login(values.username, values.password);
      if (!user) {
        setAuthError(UI.auth.invalidCredentials);
        return;
      }
      showToast(UI.auth.loginSuccess, 'success');
      navigate(ROLE_DEFAULT_ROUTE[user.role], { replace: true });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 p-8">
      <Card className="w-full max-w-md p-8">
        <div className="flex flex-col items-center text-center mb-6">
          <img
            src={getSystemLogoUrl()}
            alt={UI.system.logoAlt}
            className="h-12 w-12 mb-3"
          />
          <h1 className="text-xl font-bold text-slate-900">{UI.system.name}</h1>
          <p className="mt-1 text-sm text-slate-500">{settings.systemOwner}</p>
        </div>

        {authError && (
          <Alert tone="danger" className="mb-4">
            {authError}
          </Alert>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              {UI.auth.usernameLabel}
            </label>
            <input
              type="text"
              placeholder={UI.auth.usernamePlaceholder}
              {...register('username')}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
            {errors.username && (
              <p className="mt-1 text-xs text-red-600">{errors.username.message}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              {UI.auth.passwordLabel}
            </label>
            <input
              type="password"
              placeholder={UI.auth.passwordPlaceholder}
              {...register('password')}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
            {errors.password && (
              <p className="mt-1 text-xs text-red-600">{errors.password.message}</p>
            )}
          </div>

          <Button
            type="submit"
            isLoading={isSubmitting}
            loadingText={UI.loading.authenticating}
            className="w-full"
          >
            {UI.auth.loginButton}
          </Button>
        </form>
      </Card>
    </div>
  );
}
