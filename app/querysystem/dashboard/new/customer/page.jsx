'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { queryDb } from '@/lib/firebase';
import { btnCls, Field, inputCls, ISSUE_CATEGORIES, Msg, Page, textareaCls, useAuth } from '@/lib/querysystem/app';

export default function CustomerQueryForm() {
  const router = useRouter();
  const { user } = useAuth();
  const [form, setForm] = useState({
    customerName: '',
    username: '',
    password: '',
    email: '',
    mobile: '',
    issueCategory: ISSUE_CATEGORIES[0],
    description: '',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setError('');
    if (!form.customerName.trim() || !form.username.trim() || !form.password.trim() || !form.mobile.trim()) {
      return setError('Customer name, username, password and mobile are required.');
    }
    setBusy(true);
    try {
      await addDoc(collection(queryDb, 'customerQueries'), {
        ...form,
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
    <Page role="user" title="Customer queries" back="/querysystem/dashboard/new">
      <form onSubmit={submit} className="space-y-5 rounded-2xl border bg-white p-5 shadow-sm sm:p-6">
        <Msg>{error}</Msg>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Customer name *">
            <input className={inputCls} value={form.customerName} onChange={set('customerName')} />
          </Field>
          <Field label="Mobile *">
            <input type="tel" inputMode="tel" className={inputCls} value={form.mobile} onChange={set('mobile')} />
          </Field>
          <Field label="Username *">
            <input className={inputCls} value={form.username} onChange={set('username')} />
          </Field>
          <Field label="Password *">
            <input className={inputCls} value={form.password} onChange={set('password')} />
          </Field>
          <Field label="Email">
            <input type="email" className={inputCls} value={form.email} onChange={set('email')} />
          </Field>
          <Field label="Issue category">
            <select className={inputCls} value={form.issueCategory} onChange={set('issueCategory')}>
              {ISSUE_CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </Field>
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
