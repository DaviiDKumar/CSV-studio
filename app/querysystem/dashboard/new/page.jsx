'use client';

import { MessageSquare, Package } from 'lucide-react';
import { OptionCard, Page } from '@/lib/querysystem/app';

export default function NewQuery() {
  return (
    <Page role="user" title="Add a new query" back="/querysystem/dashboard">
      <div className="grid gap-4 sm:grid-cols-2">
        <OptionCard href="/querysystem/dashboard/new/order" icon={Package} title="Order booking" text="Book an order with resume codes." />
        <OptionCard href="/querysystem/dashboard/new/customer" icon={MessageSquare} title="Customer queries" text="ID pass, final report, sample report, fresh session." />
      </div>
    </Page>
  );
}
