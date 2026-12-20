import { useState } from 'react';
import { BadgeCheck, MapPin } from 'lucide-react';
import { api } from '../services/api';
import { useFetch } from '../hooks';
import { CardSkeletons, DemoTag, EmptyState, ErrorState, PageHeader } from '../components/ui';
import { RESOURCE_CATEGORIES, catLabel, fmtDate } from '../utils/constants';

export default function Resources() {
  const [category, setCategory] = useState('');
  const [q, setQ] = useState('');
  const { data, loading, error, reload } = useFetch(() => api.resources({ category: category || undefined, q: q || undefined }), [category, q]);
  return (
    <div className="container py-5">
      <PageHeader title="Available resources" subtitle="Items published by organizations. Quantities are self-reported and may change quickly." />
      <div className="row g-2 mb-4" style={{ maxWidth: 640 }}>
        <div className="col-sm-7"><input className="form-control" aria-label="Search resources or city" placeholder="Search item or city" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <div className="col-sm-5"><select className="form-select" aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)}><option value="">All categories</option>{RESOURCE_CATEGORIES.map((c) => <option key={c} value={c}>{catLabel(c)}</option>)}</select></div>
      </div>
      {error ? <ErrorState message={error} onRetry={reload} /> : loading ? <CardSkeletons /> : !data.length ? <EmptyState icon="PackageOpen" title="No resources found" text="Nothing is published for this filter yet." />
        : <div className="row g-3">{data.map((r) => (
          <div className="col-md-6 col-lg-4" key={r.id}><div className="wc-card hover">
            <div className="d-flex justify-content-between mb-2"><span className="badge-wc teal">{catLabel(r.category)}</span>{r.isDemo && <DemoTag />}</div>
            <h3 className="h5">{r.name}</h3><div className="num fs-3 fw-bold" style={{ color: 'var(--navy)' }}>{r.quantity} <small className="fs-6 text-muted fw-normal">{r.unit}</small></div>
            <div className="small text-muted mt-2 d-flex gap-1 align-items-center"><MapPin size={14} />{r.shelterName}, {r.city}</div>
            <div className="small text-muted d-flex gap-1 align-items-center">{r.organization}{r.organizationVerified && <BadgeCheck size={14} className="text-success" />}</div>
            <div className="small text-muted mt-2">Updated {fmtDate(r.updatedAt)}</div></div></div>))}</div>}
    </div>
  );
}
