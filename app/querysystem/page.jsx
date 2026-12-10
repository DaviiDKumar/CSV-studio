'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/querysystem/app';

export default function Home() {
  const router = useRouter();
  const { user, isAdmin, loading } = useAuth();

  useEffect(() => {
    if (loading) return;
    router.replace(!user ? '/querysystem/login' : isAdmin ? '/querysystem/admin' : '/querysystem/dashboard');
  }, [loading, user, isAdmin, router]);

  return <p className="p-8 text-sm text-gray-500">Loading...</p>;
}
