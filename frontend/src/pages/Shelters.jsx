import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BadgeCheck, Building2, MapPin, Search, Users } from 'lucide-react';
import { api } from '../services/api';
import { useFetch } from '../hooks';
import { CardSkeletons, DemoTag, EmptyState, ErrorState, PageHeader } from '../components/ui';
import { fmtDate } from '../utils/constants';

export function ShelterCard({ s }) {
  const pct = s.capacityTotal ? Math.round(((s.capacityTotal - s.capacityAvailable) / s.capacityTotal) * 100) : 0;
  return (
    <div className="wc-card hover">
      <div className="d-flex justify-content-between gap-2 mb-2"><h3 className="h5 mb-0">{s.name}</h3>{s.isDemo && <DemoTag />}</div>
      <div className="text-muted small d-flex align-items-center gap-1"><Building2 size={14} />{s.organization}
        {s.organizationVerified ? <span className="badge-wc ok ms-1"><BadgeCheck size={12} />Verified</span> : <span className="badge-wc muted ms-1">Not yet verified</span>}</div>
      <div className="text-muted small d-flex align-items-center gap-1 mt-1"><MapPin size={14} />{s.address}, {s.city}</div>
      <div className="mt-3"><div className="d-flex justify-content-between small"><span className="d-flex gap-1 align-items-center"><Users size={14} />Beds free (self-reported)</span><strong>{s.capacityAvailable} / {s.capacityTotal}</strong></div>
        <div className="progress mt-1" style={{ height: 6 }}><div className="progress-bar" style={{ width: `${pct}%`, background: 'var(--teal)' }} /></div></div>
      <div className="d-flex flex-wrap gap-1 mt-3">{(s.facilities || []).map((f) => <span key={f} className="badge-wc">{f}</span>)}</div>
      <div className="small text-muted mt-3">Updated {fmtDate(s.updatedAt)}</div>
    </div>
  );
}

export default function Shelters() {
  const [q, setQ] = useState('');
  const { data, loading, error, reload } = useFetch(() => api.shelters(), []);
  const list = useMemo(() => (data || []).filter((s) => `${s.name} ${s.city} ${s.organization}`.toLowerCase().includes(q.toLowerCase())), [data, q]);
  return (
    <div className="container py-5">
      <PageHeader title="Available shelters" subtitle="Search by city, locality or organization. Availability is reported by each organization; please call ahead where possible." />
      <div className="position-relative mb-4" style={{ maxWidth: 480 }}><Search size={18} style={{ position: 'absolute', left: 14, top: 14, color: 'var(--muted)' }} />
        <input className="form-control ps-5" placeholder="Search city or shelter name" aria-label="Search shelters" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      {error ? <ErrorState message={error} onRetry={reload} /> : loading ? <CardSkeletons /> : list.length === 0 ?
        <EmptyState icon="MapPinOff" title="No shelters match your search" text="Try another city or clear the search box." action={<button className="btn btn-outline-secondary" onClick={() => setQ('')}>Clear search</button>} />
        : <div className="row g-3">{list.map((s) => <div className="col-md-6 col-lg-4" key={s.id}><ShelterCard s={s} /></div>)}</div>}
      <p className="text-muted small mt-4">Need something not listed? <Link to="/register?role=person">Create an account to request help</Link>. A map view is on the roadmap; this build uses a searchable location list.</p>
    </div>
  );
}
