'use client';

import { useState } from 'react';
import { Page, Requests, Tabs, useDocs } from '@/lib/querysystem/app';

export default function UserResponses() {
  const [tab, setTab] = useState('order');
  const orders = useDocs('orderBookings');
  const customers = useDocs('customerQueries');
  const list = tab === 'order' ? orders : customers;

  return (
    <Page role="user" title="Old query responses" back="/querysystem/dashboard">
      <Tabs value={tab} onChange={setTab} counts={{ order: orders.docs.length, customer: customers.docs.length }} />
      <Requests
        key={tab}
        docs={list.docs}
        loading={list.loading}
        error={list.error}
        type={tab}
        renderExtra={(item) => (
          <div className="rounded-lg bg-gray-50 p-3 text-sm">
            <p className="font-semibold">Admin response</p>
            {item.response || item.remark ? (
              <div className="mt-1.5 space-y-1.5">
                {item.response && <p className="whitespace-pre-wrap">{item.response}</p>}
                {item.remark && <p className="whitespace-pre-wrap text-gray-500">Remark: {item.remark}</p>}
              </div>
            ) : (
              <p className="mt-1 text-gray-500">No response yet.</p>
            )}
          </div>
        )}
      />
    </Page>
  );
}
