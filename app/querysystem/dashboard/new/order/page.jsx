'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { queryDb } from '@/lib/firebase';
import { Plus, X } from 'lucide-react';
import { btnCls, btnLightCls, Field, inputCls, Msg, Page, textareaCls, useAuth } from '@/lib/querysystem/app';

export default function OrderBookingForm() {
  const router = useRouter();
  const { user } = useAuth();
  const [form, setForm] = useState({
    customerName: '',
    username: '',
    password: '',
    mobile: '',
    email: '',
    callerName: '',
    description: '',
  });
  const [codes, setCodes] = useState(['']); // resume code supports many answers
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const setCode = (i, v) => setCodes(codes.map((c, idx) => (idx === i ? v : c)));

  async function submit(e) {
    e.preventDefault();
    setError('');
    if (!form.customerName.trim() || !form.username.trim() || !form.password.trim() || !form.mobile.trim()) {
      return setError('Customer name, username, password and mobile number are required.');
    }
    setBusy(true);
    try {
      await addDoc(collection(queryDb, 'orderBookings'), {
        ...form,
        resumeCodes: codes.map((c) => c.trim()).filter(Boolean),
        userId: user.uid,
        userName: user.displayName || user.email,
        status: 'Pending',
        response: '',
        remark: '',
        createdAt: serverTimestamp(),
      });
      router.replace('/querysystem/dashboard/responses');
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <Page role="user" title="Order booking" back="/querysystem/dashboard/new">
      <form onSubmit={submit} className="space-y-5 rounded-2xl border bg-white p-5 shadow-sm sm:p-6">
        <Msg>{error}</Msg>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Customer name *">
            <input className={inputCls} value={form.customerName} onChange={set('customerName')} />
          </Field>
          <Field label="Mobile number *">
            <input type="tel" inputMode="tel" className={inputCls} value={form.mobile} onChange={set('mobile')} />
          </Field>
          <Field label="Username *">
            <input className={inputCls} value={form.username} onChange={set('username')} />
          </Field>
          <Field label="Password *">
            <input className={inputCls} value={form.password} onChange={set('password')} />
          </Field>
          <Field label="Email ID">
            <input type="email" className={inputCls} value={form.email} onChange={set('email')} />
          </Field>
          <Field label="Caller name">
            <input className={inputCls} value={form.callerName} onChange={set('callerName')} />
          </Field>
        </div>

        <div>
          <span className="mb-1.5 block text-sm font-medium text-gray-700">Resume codes</span>
          <div className="space-y-2">
            {codes.map((c, i) => (
              <div key={i} className="flex gap-2">
                <input className={inputCls} value={c} onChange={(e) => setCode(i, e.target.value)} placeholder={`Resume code ${i + 1}`} />
                {codes.length > 1 && (
                  <button type="button" aria-label="Remove" className={`${btnLightCls} px-3!`} onClick={() => setCodes(codes.filter((_, idx) => idx !== i))}>
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
          <button type="button" className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-blue-600 hover:underline" onClick={() => setCodes([...codes, ''])}>
            <Plus className="h-4 w-4" /> Add another resume code
          </button>
        </div>

        <Field label="Query description">
          <textarea rows={4} className={textareaCls} value={form.description} onChange={set('description')} />
        </Field>

        <button className={`${btnCls} w-full sm:w-auto`} disabled={busy}>
          {busy ? 'Submitting...' : 'Submit to admin'}
        </button>
      </form>
    </Page>
  );
}
