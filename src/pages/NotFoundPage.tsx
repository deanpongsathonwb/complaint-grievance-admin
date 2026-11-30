import { useNavigate } from 'react-router';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ROUTES, UI } from '../constants';

export function NotFoundPage() {
  const navigate = useNavigate();

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-8">
      <Card className="max-w-md w-full p-8 text-center">
        <h1 className="text-lg font-semibold text-slate-900">
          {UI.errors.pageNotFoundTitle}
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          {UI.errors.pageNotFoundMessage}
        </p>
        <div className="mt-6">
          <Button onClick={() => navigate(ROUTES.ROOT)}>
            {UI.errors.backToHome}
          </Button>
        </div>
      </Card>
    </div>
  );
}
