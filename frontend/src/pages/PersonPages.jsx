import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, FilePlus2, Hourglass, ListChecks, MapPin, Phone, Truck, Users as UsersIcon } from 'lucide-react';
import { api, parseError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useFetch } from '../hooks';
import { CATEGORIES, URGENCIES, catLabel, fmtDate } from '../utils/constants';
import { CardSkeletons, EmptyState, ErrorState, Field, Icon, PageHeader, Skeleton, StatusBadge, UrgencyBadge } from '../components/ui';
import { InfoRow, RequestActions, RequestSummary, Timeline, StepBar } from '../components/RequestParts';

export function PersonDashboard() {
  const { user } = useAuth();
  const { data, loading, error, reload } = useFetch(() => api.myRequests(), []);
  const active = (data || []).filter((r) => !['Completed', 'Cancelled', 'Rejected'].includes(r.status));
  const stat = (l, n, I, c = '') => (<div className="col-6 col-lg-3" key={l}><div className="wc-card stat-card"><div className={`stat-icon ${c}`}><I size={22} /></div><div><div className="num">{n}</div><div className="lbl">{l}</div></div></div></div>);
  return (
    <>
      <PageHeader title={`Hello, ${user.name.split(' ')[0]}`} subtitle="Here is where your requests stand." action={<Link to="/request-assistance" className="btn btn-urgent"><FilePlus2 size={18} />Request help</Link>} />
      {error ? <ErrorState message={error} onRetry={reload} /> : loading ? <CardSkeletons n={3} /> : <>
        <div className="row g-3 mb-4">{[stat('Active requests', active.length, Hourglass, 'orange'), stat('Completed', data.filter((r) => r.status === 'Completed').length, CheckCircle2, 'green'),
          stat('Pending', data.filter((r) => r.status === 'Pending').length, ListChecks), stat('Total', data.length, UsersIcon, 'teal')]}</div>
        <h2 className="h5 mb-3">Active requests</h2>
        {!active.length ? <EmptyState icon="Snowflake" title="No active requests" text="When you need shelter, food, blankets or clothing, ask here." action={<Link to="/request-assistance" className="btn btn-wc">Request help</Link>} />
          : <div className="row g-3">{active.map((r) => <div className="col-lg-6" key={r.id}><RequestSummary r={r} to={`/requests/${r.id}`} showSteps /></div>)}</div>}
        <p className="text-muted small mt-4 mb-0">Looking for a place right now? <Link to="/shelters">Browse shelters</Link> and call ahead to confirm availability.</p></>}
    </>
  );
}

export function RequestAssistance() {
  const { user } = useAuth(); const nav = useNavigate(); const toast = useToast();
  const [form, setForm] = useState({ category: '', city: user.city || '', locationDetail: '', description: '', urgency: 'medium', peopleCount: 1, contactPhone: user.phone || '' });
  const [errs, setErrs] = useState({}); const [busy, setBusy] = useState(false); const [top, setTop] = useState('');
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault(); setErrs({}); setTop('');
    if (!form.category) { setErrs({ category: 'Choose what kind of help you need' }); return; }
    setBusy(true);
    const body = { ...form, peopleCount: Number(form.peopleCount) || 1 }; if (!body.contactPhone) delete body.contactPhone;
    try { const r = await api.createRequest(body); toast.success('Request submitted. Organizations have been notified.'); nav(`/requests/${r.id}`); }
    catch (x) { const p = parseError(x); setErrs(p.fields); setTop(p.message); } finally { setBusy(false); }
  };
  return (
    <>
      <PageHeader title="Request assistance" subtitle="Tell us what you need. Only the organization and volunteer helping you will see your exact location and phone number." />
      <form className="wc-card" onSubmit={submit} noValidate style={{ maxWidth: 820 }}>
        {top && <div className="alert-box danger" role="alert">{top}</div>}
        <div className="mb-3"><div className="form-label">What do you need?</div>
          <div className="cat-picker" role="radiogroup" aria-label="Assistance category">{CATEGORIES.map((c) => (
            <button type="button" key={c.value} role="radio" aria-checked={form.category === c.value} className={form.category === c.value ? 'on' : ''} onClick={() => setForm({ ...form, category: c.value })}>
              <Icon name={c.icon} size={20} /><div className="fw-semibold mt-1">{c.label}</div><small>{c.hint}</small></button>))}</div>
          {errs.category && <div className="invalid-msg" role="alert">{errs.category}</div>}</div>
        <div className="row"><div className="col-md-6"><Field label="City / town" id="city" error={errs.city}><input id="city" className="form-control" value={form.city} onChange={set('city')} /></Field></div>
          <div className="col-md-6"><Field label="Exact location" id="loc" error={errs.locationDetail} hint="Landmark or address. Kept private until an organization accepts."><input id="loc" className="form-control" value={form.locationDetail} onChange={set('locationDetail')} /></Field></div></div>
        <Field label="Describe your situation" id="desc" error={errs.description}><textarea id="desc" rows={4} className="form-control" value={form.description} onChange={set('description')} placeholder="How many people, any health needs, how long you've been without…" /></Field>
        <div className="row"><div className="col-md-4"><Field label="Urgency" id="urg"><select id="urg" className="form-select" value={form.urgency} onChange={set('urgency')}>{URGENCIES.map((u) => <option key={u.value} value={u.value}>{u.label}</option>)}</select></Field></div>
          <div className="col-md-4"><Field label="People needing help" id="ppl" error={errs.peopleCount}><input id="ppl" type="number" min="1" className="form-control" value={form.peopleCount} onChange={set('peopleCount')} /></Field></div>
          <div className="col-md-4"><Field label="Contact phone" id="ph" error={errs.contactPhone} hint="Optional"><input id="ph" type="tel" className="form-control" value={form.contactPhone} onChange={set('contactPhone')} /></Field></div></div>
        {form.urgency === 'critical' && <div className="alert-box warn"><strong>Life-threatening emergency?</strong> Call 112 first. WinterCare cannot guarantee response time.</div>}
        <button className="btn btn-urgent btn-lg" disabled={busy}>{busy ? 'Submitting…' : 'Submit request'}</button>
      </form>
    </>
  );
}

export function MyRequests() {
  const { data, loading, error, reload } = useFetch(() => api.myRequests(), []);
  const [filter, setFilter] = useState('All');
  const tabs = ['All', 'Pending', 'In progress', 'Closed'];
  const list = (data || []).filter((r) => filter === 'All' || (filter === 'Pending' && r.status === 'Pending') || (filter === 'In progress' && ['Accepted', 'Assigned', 'In Progress'].includes(r.status)) || (filter === 'Closed' && ['Completed', 'Cancelled', 'Rejected'].includes(r.status)));
  return (
    <>
      <PageHeader title="My requests" subtitle="Track every request from submission to completion." action={<Link to="/request-assistance" className="btn btn-wc"><FilePlus2 size={16} />New request</Link>} />
      <div className="tabs" role="tablist">{tabs.map((t) => <button key={t} role="tab" aria-selected={filter === t} className={filter === t ? 'on' : ''} onClick={() => setFilter(t)}>{t}</button>)}</div>
      {error ? <ErrorState message={error} onRetry={reload} /> : loading ? <CardSkeletons n={2} /> : !list.length ? <EmptyState icon="Inbox" title="Nothing here yet" text="Requests you submit will show up here." />
        : <div className="row g-3">{list.map((r) => <div className="col-lg-6" key={r.id}><RequestSummary r={r} to={`/requests/${r.id}`} showSteps><RequestActions r={r} user={{ role: 'person' }} onChanged={() => reload(true)} compact /></RequestSummary></div>)}</div>}
    </>
  );
}

// Shared detail view for every role (the API decides what each role may see).
export function RequestDetail() {
  const { id } = useParams(); const { user } = useAuth();
  const { data: r, loading, error, reload } = useFetch(() => api.request(id), [id]);
  const back = { person: '/requests', org: '/org/requests', volunteer: '/volunteer/assignments', admin: '/admin' }[user.role];
  return (
    <>
      <Link to={back} className="d-inline-flex gap-1 align-items-center mb-3"><ArrowLeft size={16} />Back</Link>
      {error ? <ErrorState message={error} onRetry={reload} /> : loading ? <div className="wc-card"><Skeleton lines={6} /></div> : (
        <div className="row g-3">
          <div className="col-lg-7"><div className="wc-card">
            <div className="d-flex justify-content-between flex-wrap gap-2 mb-3"><div className="d-flex gap-2 align-items-center"><h1 className="h4 mb-0">{catLabel(r.category)} request</h1><UrgencyBadge urgency={r.urgency} /></div><StatusBadge status={r.status} /></div>
            {!['Cancelled', 'Rejected'].includes(r.status) && <div className="mb-3"><StepBar status={r.status} /></div>}
            <p>{r.description}</p><hr />
            <InfoRow icon={MapPin} label="Area">{r.city}</InfoRow>
            {r.locationDetail ? <InfoRow icon={MapPin} label="Exact location (private)">{r.locationDetail}</InfoRow> : <div className="small text-muted mb-2">Exact location is hidden until you are assigned to this request.</div>}
            {r.contactPhone && <InfoRow icon={Phone} label="Contact phone (private)">{r.contactPhone}</InfoRow>}
            <InfoRow icon={UsersIcon} label="People">{r.peopleCount}</InfoRow>
            {r.volunteer && <InfoRow icon={Truck} label="Volunteer">{r.volunteer.name}</InfoRow>}
            {r.status === 'Rejected' && r.rejectionReason && <div className="alert-box danger mt-3"><div><strong>Declined:</strong> {r.rejectionReason}</div></div>}
            {r.pickup && <div className="alert-box info mt-3 flex-column gap-1 mb-0"><strong>Pickup from {r.pickup.organization}</strong><span>{r.pickup.shelter}, {r.pickup.address}</span>{r.pickup.phone && <span>Call: {r.pickup.phone}</span>}</div>}
            <div className="d-flex gap-2 flex-wrap mt-4"><RequestActions r={r} user={user} onChanged={() => reload(true)} /></div>
            <div className="small text-muted mt-3">Submitted {fmtDate(r.createdAt)} · Last update {fmtDate(r.updatedAt)}</div>
          </div></div>
          <div className="col-lg-5"><div className="wc-card"><h2 className="h5 mb-3">Status timeline</h2><Timeline request={r} /></div></div>
        </div>)}
    </>
  );
}
