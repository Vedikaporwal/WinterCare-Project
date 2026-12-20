import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Area, AreaChart } from 'recharts';
import { Building2, CheckCircle2, ClipboardList, Hourglass, ShieldAlert, UserCheck, Users } from 'lucide-react';
import { api, parseError } from '../services/api';
import { useToast } from '../context/ToastContext';
import { useFetch } from '../hooks';
import { catLabel, fmtDate } from '../utils/constants';
import { CardSkeletons, ConfirmDialog, EmptyState, ErrorState, PageHeader, StatusBadge, UrgencyBadge } from '../components/ui';

const COLORS = ['#0b2545', '#0c8f8f', '#2f6fb0', '#d9730d', '#8da9c4', '#1f8a4c'];
const Tbl = ({ head, children }) => (<div className="table-scroll"><table className="table-wc"><thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead><tbody>{children}</tbody></table></div>);

export function AdminDashboard() {
  const ov = useFetch(() => api.adminOverview(), []);
  const [tab, setTab] = useState('requests');
  const reqs = useFetch(() => api.adminRequests(), []);
  const logs = useFetch(() => api.adminAudit(), []);
  const sus = useFetch(() => api.adminSuspicious(), []);
  const t = ov.data?.totals;
  const stat = (l, n, I, c = '') => (<div className="col-6 col-lg-3" key={l}><div className="wc-card stat-card"><div className={`stat-icon ${c}`}><I size={22} /></div><div><div className="num">{n}</div><div className="lbl">{l}</div></div></div></div>);
  const status = ov.data && Object.entries(ov.data.requestsByStatus).map(([name, value]) => ({ name, value }));
  const cats = ov.data && Object.entries(ov.data.requestsByCategory).map(([k, value]) => ({ name: catLabel(k), value }));
  return (
    <>
      <PageHeader title="Platform overview" subtitle="Live figures computed from platform records." />
      {ov.error ? <ErrorState message={ov.error} onRetry={ov.reload} /> : ov.loading ? <CardSkeletons n={4} /> : <>
        <div className="row g-3 mb-3">{[stat('Registered users', t.users, Users), stat('Organizations', t.organizations, Building2, 'teal'), stat('Active volunteers', t.activeVolunteers, UserCheck, 'green'), stat('Total requests', t.requests, ClipboardList),
          stat('Pending', t.pending, Hourglass, 'orange'), stat('Completed', t.completed, CheckCircle2, 'green')]}</div>
        <div className="row g-3 mb-4">
          <div className="col-lg-7"><div className="wc-card"><h2 className="h6">Requests, last 14 days</h2><div style={{ height: 240 }}><ResponsiveContainer><AreaChart data={ov.data.requestsPerDay}><CartesianGrid strokeDasharray="3 3" stroke="#e3eaf2" /><XAxis dataKey="date" tickFormatter={(d) => d.slice(5)} fontSize={12} /><YAxis allowDecimals={false} fontSize={12} /><Tooltip /><Area dataKey="total" name="Requests" stroke="#0c8f8f" fill="#dff5f4" strokeWidth={2} /></AreaChart></ResponsiveContainer></div></div></div>
          <div className="col-lg-5"><div className="wc-card"><h2 className="h6">By status</h2>{status.length ? <div style={{ height: 240 }}><ResponsiveContainer><PieChart><Pie data={status} dataKey="value" nameKey="name" innerRadius={52} outerRadius={85} paddingAngle={2}>{status.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}</Pie><Tooltip /></PieChart></ResponsiveContainer></div> : <p className="text-muted">No data yet.</p>}
            <div className="d-flex flex-wrap gap-2 small">{status.map((s, i) => <span key={s.name} className="d-inline-flex align-items-center gap-1"><i style={{ width: 10, height: 10, borderRadius: 3, background: COLORS[i % COLORS.length] }} />{s.name} ({s.value})</span>)}</div></div></div>
          <div className="col-12"><div className="wc-card"><h2 className="h6">By category</h2><div style={{ height: 200 }}><ResponsiveContainer><BarChart data={cats}><CartesianGrid strokeDasharray="3 3" stroke="#e3eaf2" /><XAxis dataKey="name" fontSize={12} /><YAxis allowDecimals={false} fontSize={12} /><Tooltip /><Bar dataKey="value" name="Requests" fill="#2f6fb0" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer></div></div></div>
        </div></>}
      <div className="tabs">{[['requests', 'Monitor requests'], ['suspicious', `Suspicious activity${sus.data?.length ? ` (${sus.data.length})` : ''}`], ['logs', 'Activity log']].map(([k, l]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}</div>
      <div className="wc-card">
        {tab === 'requests' && (reqs.loading ? <p className="text-muted">Loading…</p> : !reqs.data?.length ? <EmptyState title="No requests yet" /> :
          <Tbl head={['Category', 'City', 'Urgency', 'Status', 'Created', '']}>{reqs.data.slice(0, 50).map((r) => (<tr key={r.id}><td className="fw-semibold">{catLabel(r.category)}</td><td>{r.city}</td><td><UrgencyBadge urgency={r.urgency} /></td><td><StatusBadge status={r.status} /></td><td className="text-muted">{fmtDate(r.createdAt)}</td><td><Link to={`/requests/${r.id}`}>Open</Link></td></tr>))}</Tbl>)}
        {tab === 'suspicious' && (sus.loading ? <p className="text-muted">Loading…</p> : !sus.data?.length ? <EmptyState icon="ShieldCheck" title="Nothing suspicious detected" text="Rules: 4+ requests in 24h, 3+ cancellations, 2+ rejections for one account. These are prompts for human review only." />
          : <Tbl head={['Signal', 'Severity', 'Account', 'Detail']}>{sus.data.map((f, i) => (<tr key={i}><td className="fw-semibold"><ShieldAlert size={14} className="me-1 text-warning" />{f.type}</td><td><span className={`badge-wc ${f.severity === 'medium' ? 'warn' : 'muted'}`}>{f.severity}</span></td><td>{f.userName}</td><td className="text-muted">{f.detail}</td></tr>))}</Tbl>)}
        {tab === 'logs' && (logs.loading ? <p className="text-muted">Loading…</p> : !logs.data?.length ? <EmptyState title="No activity yet" /> :
          <Tbl head={['When', 'Action', 'Actor role', 'Entity']}>{logs.data.slice(0, 80).map((l) => (<tr key={l.id}><td className="text-muted text-nowrap">{fmtDate(l.createdAt)}</td><td className="fw-semibold">{l.action}</td><td>{l.actorRole}</td><td className="text-muted">{l.entityId}</td></tr>))}</Tbl>)}
      </div>
    </>
  );
}

export function UserManagement() {
  const toast = useToast();
  const { data, loading, error, reload } = useFetch(() => api.adminUsers(), []);
  const [q, setQ] = useState(''); const [target, setTarget] = useState(null);
  const list = (data || []).filter((u) => `${u.name} ${u.email} ${u.role}`.toLowerCase().includes(q.toLowerCase()));
  const toggle = async () => { try { await api.adminSetUser(target.id, target.status === 'active' ? 'suspended' : 'active'); toast.success('User updated'); setTarget(null); reload(true); } catch (e) { toast.error(parseError(e).message); setTarget(null); } };
  return (
    <>
      <PageHeader title="User management" subtitle="Suspending an account blocks it immediately, including active sessions." />
      <input className="form-control mb-3" style={{ maxWidth: 360 }} placeholder="Search name, email or role" aria-label="Search users" value={q} onChange={(e) => setQ(e.target.value)} />
      {error ? <ErrorState message={error} onRetry={reload} /> : loading ? <CardSkeletons n={1} /> : <div className="wc-card"><Tbl head={['Name', 'Email', 'Role', 'City', 'Status', 'Joined', '']}>{list.map((u) => (
        <tr key={u.id}><td className="fw-semibold">{u.name}{u.isDemo && <span className="badge-wc muted ms-2">Demo</span>}</td><td>{u.email}</td><td><span className="badge-wc info">{u.role}</span></td><td>{u.city || '-'}</td>
          <td><span className={`badge-wc ${u.status === 'active' ? 'ok' : 'danger'}`}>{u.status}</span></td><td className="text-muted">{fmtDate(u.createdAt)}</td>
          <td>{u.role !== 'admin' && <button className={`btn btn-sm ${u.status === 'active' ? 'btn-outline-danger' : 'btn-outline-secondary'}`} onClick={() => setTarget(u)}>{u.status === 'active' ? 'Suspend' : 'Reactivate'}</button>}</td></tr>))}</Tbl></div>}
      {target && <ConfirmDialog danger={target.status === 'active'} title={`${target.status === 'active' ? 'Suspend' : 'Reactivate'} ${target.name}?`} message={target.status === 'active' ? 'They will be signed out and unable to use WinterCare until reactivated.' : 'They will be able to log in again.'} confirmLabel={target.status === 'active' ? 'Suspend account' : 'Reactivate'} onClose={() => setTarget(null)} onConfirm={toggle} />}
    </>
  );
}

export function OrgManagement() {
  const toast = useToast();
  const { data, loading, error, reload } = useFetch(() => api.adminOrgs(), []);
  const patch = async (id, body, msg) => { try { await api.adminUpdateOrg(id, body); toast.success(msg); reload(true); } catch (e) { toast.error(parseError(e).message); } };
  return (
    <>
      <PageHeader title="Organization management" subtitle="Only verify organizations you have checked. The Verified badge is shown to the public." />
      {error ? <ErrorState message={error} onRetry={reload} /> : loading ? <CardSkeletons n={1} /> : !data.length ? <EmptyState title="No organizations yet" /> : <div className="wc-card"><Tbl head={['Organization', 'Contact', 'Shelters', 'Verified', 'Status', 'Actions']}>{data.map((o) => (
        <tr key={o.id}><td className="fw-semibold">{o.name}{o.isDemo && <span className="badge-wc muted ms-2">Demo</span>}</td><td>{o.contactEmail}</td><td>{o.shelterCount}</td>
          <td><span className={`badge-wc ${o.verified ? 'ok' : 'muted'}`}>{o.verified ? 'Verified' : 'Unverified'}</span></td><td><span className={`badge-wc ${o.status === 'active' ? 'ok' : 'danger'}`}>{o.status}</span></td>
          <td className="text-nowrap"><button className="btn btn-sm btn-outline-secondary me-1" onClick={() => patch(o.id, { verified: !o.verified }, o.verified ? 'Verification removed' : 'Organization verified')}>{o.verified ? 'Remove badge' : 'Verify'}</button>
            <button className={`btn btn-sm ${o.status === 'active' ? 'btn-outline-danger' : 'btn-outline-secondary'}`} onClick={() => patch(o.id, { status: o.status === 'active' ? 'suspended' : 'active' }, 'Organization updated')}>{o.status === 'active' ? 'Suspend' : 'Reactivate'}</button></td></tr>))}</Tbl></div>}
    </>
  );
}
