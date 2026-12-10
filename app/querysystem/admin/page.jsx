'use client';

import { useState } from 'react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { queryDb } from '@/lib/firebase';
import { btnCls, Msg, Page, Requests, Tabs, textareaCls, useDocs } from '@/lib/querysystem/app';

// Simple admin reply: Pending/Done + response + remark.
function Reply({ item, type }) {
  const [status, setStatus] = useState(item.status);
  const [response, setResponse] = useState(item.response || '');
  const [remark, setRemark] = useState(item.remark || '');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  async function save() {
    setBusy(true);
    setSaved(false);
    setError('');
    try {
      await updateDoc(doc(queryDb, type === 'order' ? 'orderBookings' : 'customerQueries', item.id), {
        status,
        response: response.trim(),
        remark: remark.trim(),
        respondedAt: serverTimestamp(),
      });
      setSaved(true);
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  }

  return (
    <div className="space-y-3 rounded-lg bg-gray-50 p-3">
      <div className="grid grid-cols-2 gap-1 rounded-lg bg-gray-200/70 p-1">
        {['Pending', 'Done'].map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setStatus(s)}
            className={`rounded-md py-2 text-sm font-medium transition ${
              status === s ? (s === 'Done' ? 'bg-green-600 text-white shadow-sm' : 'bg-amber-500 text-white shadow-sm') : 'text-gray-600'
            }`}
          >
            {s}
          </button>
        ))}
      </div>
      <textarea rows={3} className={textareaCls} placeholder="Response" value={response} onChange={(e) => setResponse(e.target.value)} />
      <textarea rows={2} className={textareaCls} placeholder="Remark" value={remark} onChange={(e) => setRemark(e.target.value)} />
      <Msg>{error}</Msg>
      <div className="flex items-center gap-3">
        <button className={`${btnCls} w-full sm:w-auto`} onClick={save} disabled={busy}>
          {busy ? 'Saving...' : 'Save'}
        </button>
        {saved && <span className="text-sm font-medium text-green-700">Saved</span>}
      </div>
    </div>
  );
}

export default function AdminHome() {
  const [tab, setTab] = useState('order');
  const orders = useDocs('orderBookings');
  const customers = useDocs('customerQueries');
  const list = tab === 'order' ? orders : customers;

  return (
    <Page role="admin" title="All queries">
      <Tabs value={tab} onChange={setTab} counts={{ order: orders.docs.length, customer: customers.docs.length }} />
      <Requests
        key={tab}
        docs={list.docs}
        loading={list.loading}
        error={list.error}
        type={tab}
        showUser
        renderExtra={(item) => <Reply item={item} type={tab} />}
      />
    </Page>
  );
}
