import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, HandHeart, Truck } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useFetch } from '../hooks';
import { CardSkeletons, EmptyState, ErrorState, PageHeader } from '../components/ui';
import { RequestActions, RequestSummary } from '../components/RequestParts';

export function VolunteerDashboard() {
  const { user } = useAuth();
  const opp = useFetch(() => api.opportunities(), []);
  const mine = useFetch(() => api.assignments(), []);
  const active = (mine.data || []).filter((r) => ['Assigned', 'In Progress'].includes(r.status));
  const stat = (l, n, I, c = '') => (<div className="col-6 col-lg-4" key={l}><div className="wc-card stat-card"><div className={`stat-icon ${c}`}><I size={22} /></div><div><div className="num">{n}</div><div className="lbl">{l}</div></div></div></div>);
  return (
    <>
      <PageHeader title={`Thank you, ${user.name.split(' ')[0]}`} subtitle={`Showing opportunities in ${user.city || 'your city'}.`} action={<Link to="/volunteer/opportunities" className="btn btn-wc"><HandHeart size={16} />Find opportunities</Link>} />
      {mine.error ? <ErrorState message={mine.error} onRetry={mine.reload} /> : (mine.loading || opp.loading) ? <CardSkeletons n={2} /> : <>
        <div className="row g-3 mb-4">{[stat('Open near you', opp.data?.length ?? 0, HandHeart, 'orange'), stat('My active deliveries', active.length, Truck, 'teal'), stat('Completed', (mine.data || []).filter((r) => r.status === 'Completed').length, CheckCircle2, 'green')]}</div>
        <h2 className="h5 mb-3">Active deliveries</h2>
        {!active.length ? <EmptyState icon="Truck" title="No active deliveries" text="Accept an opportunity to see pickup and delivery details." action={<Link to="/volunteer/opportunities" className="btn btn-wc">Browse opportunities</Link>} />
          : <div className="row g-3">{active.map((r) => <div className="col-lg-6" key={r.id}><RequestSummary r={r} to={`/requests/${r.id}`} showSteps><RequestActions r={r} user={user} compact onChanged={() => mine.reload(true)} /></RequestSummary></div>)}</div>}</>}
    </>
  );
}

export function Opportunities() {
  const { user } = useAuth();
  const [all, setAll] = useState(false);
  const { data, loading, error, reload } = useFetch(() => api.opportunities(all), [all]);
  return (
    <>
      <PageHeader title="Available opportunities" subtitle="Requests accepted by an organization and waiting for a volunteer. You can take requests in your own city."
        action={<label className="d-flex gap-2 align-items-center"><input type="checkbox" className="form-check-input mt-0" checked={all} onChange={(e) => setAll(e.target.checked)} />Show other cities</label>} />
      {error ? <ErrorState message={error} onRetry={reload} /> : loading ? <CardSkeletons n={2} /> : !data.length ? <EmptyState icon="HeartHandshake" title="No open opportunities" text={all ? 'Nothing is waiting for a volunteer right now.' : `Nothing waiting in ${user.city || 'your city'} right now. Try “Show other cities”.`} />
        : <div className="row g-3">{data.map((r) => {
          const eligible = r.city?.toLowerCase() === user.city?.toLowerCase();
          return (<div className="col-lg-6" key={r.id}><RequestSummary r={r} to={`/requests/${r.id}`}>{eligible ? <RequestActions r={r} user={user} compact onChanged={() => reload(true)} /> : <span className="small text-muted align-self-center">Outside your city</span>}</RequestSummary></div>);
        })}</div>}
    </>
  );
}

export function MyAssignments() {
  const { user } = useAuth();
  const { data, loading, error, reload } = useFetch(() => api.assignments(), []);
  const [tab, setTab] = useState('active');
  const list = (data || []).filter((r) => (tab === 'active' ? ['Assigned', 'In Progress'].includes(r.status) : r.status === 'Completed'));
  return (
    <>
      <PageHeader title="My assignments" subtitle="Only you can see the private details of your assignments." />
      <div className="tabs">{[['active', 'Active'], ['history', 'Volunteering history']].map(([k, l]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}</div>
      {error ? <ErrorState message={error} onRetry={reload} /> : loading ? <CardSkeletons n={2} /> : !list.length ? <EmptyState icon="ClipboardList" title={tab === 'active' ? 'No active assignments' : 'No completed deliveries yet'} />
        : <div className="row g-3">{list.map((r) => <div className="col-lg-6" key={r.id}><RequestSummary r={r} to={`/requests/${r.id}`} showSteps><RequestActions r={r} user={user} compact onChanged={() => reload(true)} /></RequestSummary></div>)}</div>}
    </>
  );
}
