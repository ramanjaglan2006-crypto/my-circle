'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/authContext';
import AppShell from '@/components/AppShell';
import { LoadingCards } from '@/components/StateViews';

export default function RequireAuth({ children, pendingIncomingCount = 0 }) {
  const { loading, isAuthenticated } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !isAuthenticated) {
      router.replace('/login');
    }
  }, [isAuthenticated, loading, router]);

  if (loading || !isAuthenticated) {
    return (
      <AppShell>
        <div className="page-header">
          <h1>Loading your circle…</h1>
        </div>
        <LoadingCards count={3} />
      </AppShell>
    );
  }

  return <AppShell pendingIncomingCount={pendingIncomingCount}>{children}</AppShell>;
}
