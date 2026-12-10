'use client';

import { Inbox, Plus } from 'lucide-react';
import { OptionCard, Page, useAuth } from '@/lib/querysystem/app';

export default function UserHome() {
  const { user } = useAuth();
  const name = (user?.displayName || user?.email || '').split(/[ @]/)[0];

  return (
    <Page role="user" title={`Hi${name ? `, ${name}` : ''}`}>
      <div className="grid gap-4 sm:grid-cols-2">
        <OptionCard href="/querysystem/dashboard/new" icon={Plus} title="Add a new query" text="Send an order booking or customer query to admin." />
        <OptionCard href="/querysystem/dashboard/responses" icon={Inbox} title="Old query responses" text="See your earlier queries and admin replies." />
      </div>
    </Page>
  );
}
