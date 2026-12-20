import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, Mail, ShieldCheck, Eye, Scale } from 'lucide-react';
import { api, parseError } from '../services/api';
import { useToast } from '../context/ToastContext';
import { Disclaimer, Field, Icon, PageHeader } from '../components/ui';

export function About() {
  return (
    <div className="container py-5" style={{ maxWidth: 900 }}>
      <PageHeader title="About WinterCare" subtitle="No One Should Face Winter Alone." />
      <Disclaimer />
      <div className="wc-card mb-3"><h2 className="h4">The problem</h2><p className="mb-0">Every winter, people lose time looking for a warm place, a blanket or a hot meal, while nearby shelters and volunteers have capacity but no easy way to be found. Coordination happens through scattered phone calls and messages.</p></div>
      <div className="wc-card mb-3"><h2 className="h4">What we built</h2><p className="mb-0">WinterCare is one place where people ask for help, organizations publish what they have and accept requests, and volunteers take deliveries, with every step tracked until completion.</p></div>
      <div className="row g-3">{[[ShieldCheck, 'Privacy first', 'Exact locations and phone numbers are shown only to the people involved in a request.'], [Eye, 'Honest data', 'Availability is self-reported by organizations. Only admin-reviewed organizations carry a Verified badge.'], [Scale, 'Accountable', 'Status changes are rule-checked and recorded in an audit trail.']].map(([I, t, d]) => (
        <div className="col-md-4" key={t}><div className="wc-card"><div className="stat-icon mb-3"><I size={22} /></div><h3 className="h6">{t}</h3><p className="text-muted small mb-0">{d}</p></div></div>))}</div>
    </div>
  );
}

const HOW = [
  ['person', 'If you need help', ['Create an account and open “Request help”.', 'Pick a category, add your city and what you need.', 'Track the request: Pending → Accepted → Assigned → In Progress → Completed.', 'You can cancel any time before it is accepted.']],
  ['org', 'If you run a shelter or NGO', ['Register your organization and add shelter details.', 'Publish resources and keep quantities current.', 'Review incoming requests, accept or decline with a reason.', 'Assign a volunteer or let one claim it, then follow it to completion.']],
  ['volunteer', 'If you want to volunteer', ['Register with your city and skills.', 'Browse accepted requests in your city.', 'Take an assignment: you get pickup and delivery details.', 'Update progress and mark it completed.']],
];
export function HowItWorks() {
  return (
    <div className="container py-5">
      <PageHeader title="How it works" subtitle="Three roles, one connected workflow." />
      <div className="row g-3">{HOW.map(([, title, steps]) => (
        <div className="col-lg-4" key={title}><div className="wc-card"><h2 className="h5 mb-3">{title}</h2><ol className="ps-3 mb-0 d-grid gap-2">{steps.map((s) => <li key={s}>{s}</li>)}</ol></div></div>))}</div>
      <div className="text-center mt-4"><Link to="/register" className="btn btn-wc btn-lg">Get started</Link></div>
    </div>
  );
}

export function Contact() {
  const toast = useToast();
  const [form, setForm] = useState({ name: '', email: '', message: '' }); const [errs, setErrs] = useState({}); const [busy, setBusy] = useState(false); const [sent, setSent] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErrs({});
    try { await api.contact(form); setSent(true); toast.success('Message sent. Thank you!'); } catch (x) { const p = parseError(x); setErrs(p.fields); toast.error(p.message); } finally { setBusy(false); }
  };
  return (
    <div className="container py-5" style={{ maxWidth: 720 }}>
      <PageHeader title="Contact & support" subtitle="Questions, feedback or want to partner with us?" />
      <Disclaimer />
      {sent ? <div className="wc-card text-center py-5"><Heart className="mb-2" style={{ color: 'var(--teal)' }} /><h2 className="h4">Message received</h2><p className="text-muted mb-0">We'll get back to you by email.</p></div> : (
        <form className="wc-card" onSubmit={submit} noValidate>
          <Field label="Your name" id="cn" error={errs.name}><input id="cn" className="form-control" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
          <Field label="Email" id="ce" error={errs.email}><input id="ce" type="email" className="form-control" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
          <Field label="Message" id="cm" error={errs.message}><textarea id="cm" rows={5} className="form-control" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} /></Field>
          <button className="btn btn-wc" disabled={busy}><Mail size={16} />{busy ? 'Sending…' : 'Send message'}</button>
        </form>)}
    </div>
  );
}
export { Icon };
