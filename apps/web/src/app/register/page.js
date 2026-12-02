'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/authContext';
import AppShell from '@/components/AppShell';
import AuthForm from '@/components/AuthForm';

export default function RegisterPage() {
  const { isAuthenticated, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && isAuthenticated) {
      router.replace('/');
    }
  }, [isAuthenticated, loading, router]);

  return (
    <AppShell>
      <div className="auth-shell">
        <AuthForm mode="register" />
      </div>
    </AppShell>
  );
}
