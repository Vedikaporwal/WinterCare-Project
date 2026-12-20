import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ClipboardList, Edit3, Hourglass, Plus, Trash2, Truck, Users } from 'lucide-react';
import { api, parseError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useFetch } from '../hooks';
import { FACILITIES, RESOURCE_CATEGORIES, catLabel, fmtDate } from '../utils/constants';
import { CardSkeletons, ConfirmDialog, EmptyState, ErrorState, Field, Modal, PageHeader, StatusBadge } from '../components/ui';
import { RequestActions, RequestSummary } from '../components/RequestParts';

export function OrgDashboard() {
  const { user } = useAuth();
  const reqs = useFetch(() => api.orgRequests(), []);
  const shelters = useFetch(() => api.orgShelters(), []);
  const org = useFetch(() => api.orgProfile(), []);
  const list = reqs.data || [];
  const mine = list.filter((r) => r.orgId === user.orgId);
  const pending = list.filter((r) => r.status === 'Pending');
  const stat = (l, n, I, c = '') => (<div className="col-6 col-lg-3" key={l}><div className="wc-card stat-card"><div className={`stat-icon ${c}`}><I size={22} /></div><div><div className="num">{n}</div><div className="lbl">{l}</div></div></div></div>);
  return (
    <>
      <PageHeader title={org.data?.name || 'Organization'} subtitle="Review incoming requests and keep your resources current." action={<Link to="/org/requests" className="btn btn-wc"><ClipboardList size={16} />Manage requests</Link>} />
      {org.data && !org.data.verified && <div className="alert-box info">Your organization is not yet verified by a WinterCare admin. You can operate normally; public listings show a “Not yet verified” label until review.</div>}
      {reqs.error ? <ErrorState message={reqs.error} onRetry={reqs.reload} /> : reqs.loading ? <CardSkeletons n={2} /> : <>
        <div className="row g-3 mb-4">{[stat('New requests', pending.length, Hourglass, 'orange'), stat('In progress', mine.filter((r) => ['Accepted', 'Assigned', 'In Progress'].includes(r.status)).length, Truck, 'teal'),
          stat('Completed', mine.filter((r) => r.status === 'Completed').length, CheckCircle2, 'green'), stat('Shelters', shelters.data?.length ?? '-', Users)]}</div>
        <h2 className="h5 mb-3">Newest requests awaiting a decision</h2>
        {!pending.length ? <EmptyState icon="Inbox" title="No pending requests" text="New requests will appear here and you will get a notification." />
          : <div className="row g-3">{pending.slice(0, 4).map((r) => <div className="col-lg-6" key={r.id}><RequestSummary r={r} to={`/requests/${r.id}`}><RequestActions r={r} user={user} compact onChanged={() => reqs.reload(true)} /></RequestSummary></div>)}</div>}</>}
    </>
  );
}

export function ManageRequests() {
  const { user } = useAuth();
  const { data, loading, error, reload } = useFetch(() => api.orgRequests(), []);
  const [tab, setTab] = useState('new');
  const tabs = { new: ['New', (r) => r.status === 'Pending'], active: ['Active', (r) => r.orgId === user.orgId && ['Accepted', 'Assigned', 'In Progress'].includes(r.status)], done: ['Completed records', (r) => r.orgId === user.orgId && r.status === 'Completed'], other: ['Declined', (r) => r.orgId === user.orgId && r.status === 'Rejected'] };
  const list = (data || []).filter(tabs[tab][1]);
  useEffect(() => { const t = setInterval(() => reload(true), 15000); return () => clearInterval(t); }, [reload]);
  return (
    <>
      <PageHeader title="Manage requests" subtitle="Exact addresses and phone numbers unlock after you accept a request." />
      <div className="tabs" role="tablist">{Object.entries(tabs).map(([k, [l, f]]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l} <span className="badge-wc muted ms-1">{(data || []).filter(f).length}</span></button>)}</div>
      {error ? <ErrorState message={error} onRetry={reload} /> : loading ? <CardSkeletons n={2} /> : !list.length ? <EmptyState icon="ClipboardCheck" title="Nothing in this list" text="Switch tabs or check back soon." />
        : <div className="row g-3">{list.map((r) => <div className="col-lg-6" key={r.id}><RequestSummary r={r} to={`/requests/${r.id}`} showSteps><RequestActions r={r} user={user} compact onChanged={() => reload(true)} /></RequestSummary></div>)}</div>}
    </>
  );
}

const emptyShelter = { name: '', address: '', city: '', contactPhone: '', contactEmail: '', capacityTotal: 20, capacityAvailable: 20, facilities: [] };
function ShelterForm({ initial, onClose, onSaved }) {
  const toast = useToast();
  const [f, setF] = useState({ ...emptyShelter, ...initial }); const [errs, setErrs] = useState({}); const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const toggle = (x) => setF({ ...f, facilities: f.facilities.includes(x) ? f.facilities.filter((y) => y !== x) : [...f.facilities, x] });
  const save = async () => {
    setBusy(true); setErrs({});
    const body = { name: f.name, address: f.address, city: f.city, contactPhone: f.contactPhone || '', contactEmail: f.contactEmail || '', capacityTotal: Number(f.capacityTotal), capacityAvailable: Number(f.capacityAvailable), facilities: f.facilities };
    try { initial?.id ? await api.updateShelter(initial.id, body) : await api.createShelter(body); toast.success('Shelter saved'); onSaved(); } catch (x) { const p = parseError(x); setErrs(p.fields); toast.error(p.message); } finally { setBusy(false); }
  };
  return (
    <Modal title={initial?.id ? 'Edit shelter' : 'Add shelter'} onClose={onClose} footer={<><button className="btn btn-outline-secondary" onClick={onClose}>Cancel</button><button className="btn btn-wc" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save shelter'}</button></>}>
      <Field label="Shelter name" id="sn" error={errs.name}><input id="sn" className="form-control" value={f.name} onChange={set('name')} /></Field>
      <Field label="Address" id="sa" error={errs.address}><input id="sa" className="form-control" value={f.address} onChange={set('address')} /></Field>
      <div className="row"><div className="col-6"><Field label="City" id="sc" error={errs.city}><input id="sc" className="form-control" value={f.city} onChange={set('city')} /></Field></div>
        <div className="col-6"><Field label="Contact phone" id="sp" error={errs.contactPhone}><input id="sp" className="form-control" value={f.contactPhone} onChange={set('contactPhone')} /></Field></div></div>
      <div className="row"><div className="col-6"><Field label="Total capacity" id="st" error={errs.capacityTotal}><input id="st" type="number" min="0" className="form-control" value={f.capacityTotal} onChange={set('capacityTotal')} /></Field></div>
        <div className="col-6"><Field label="Available now" id="sv" error={errs.capacityAvailable}><input id="sv" type="number" min="0" className="form-control" value={f.capacityAvailable} onChange={set('capacityAvailable')} /></Field></div></div>
      <div className="form-label">Facilities</div><div className="d-flex flex-wrap gap-2">{FACILITIES.map((x) => <button type="button" key={x} className={`btn btn-sm ${f.facilities.includes(x) ? 'btn-teal' : 'btn-outline-secondary'}`} aria-pressed={f.facilities.includes(x)} onClick={() => toggle(x)}>{x}</button>)}</div>
    </Modal>
  );
}
function ResourceForm({ shelterId, initial, onClose, onSaved }) {
  const toast = useToast();
  const [f, setF] = useState({ category: 'blankets', name: '', quantity: 0, unit: 'pcs', ...initial }); const [errs, setErrs] = useState({}); const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const save = async () => {
    setBusy(true); setErrs({});
    const body = { category: f.category, name: f.name, quantity: Number(f.quantity), unit: f.unit };
    try { initial?.id ? await api.updateResource(initial.id, body) : await api.createResource(shelterId, body); toast.success('Resource saved'); onSaved(); } catch (x) { const p = parseError(x); setErrs(p.fields); toast.error(p.message); } finally { setBusy(false); }
  };
  return (
    <Modal title={initial?.id ? 'Edit resource' : 'Publish resource'} onClose={onClose} footer={<><button className="btn btn-outline-secondary" onClick={onClose}>Cancel</button><button className="btn btn-wc" disabled={busy} onClick={save}>Save</button></>}>
      <Field label="Category" id="rc"><select id="rc" className="form-select" value={f.category} onChange={set('category')}>{RESOURCE_CATEGORIES.map((c) => <option key={c} value={c}>{catLabel(c)}</option>)}</select></Field>
      <Field label="Item name" id="rn" error={errs.name}><input id="rn" className="form-control" value={f.name} onChange={set('name')} /></Field>
      <div className="row"><div className="col-6"><Field label="Quantity available" id="rq" error={errs.quantity}><input id="rq" type="number" min="0" className="form-control" value={f.quantity} onChange={set('quantity')} /></Field></div>
        <div className="col-6"><Field label="Unit" id="ru" error={errs.unit}><input id="ru" className="form-control" value={f.unit} onChange={set('unit')} /></Field></div></div>
    </Modal>
  );
}

export function ManageResources() {
  const toast = useToast();
  const shelters = useFetch(() => api.orgShelters(), []);
  const [sel, setSel] = useState(null);
  const [dlg, setDlg] = useState(null);
  useEffect(() => { if (shelters.data?.length && !shelters.data.find((s) => s.id === sel)) setSel(shelters.data[0].id); }, [shelters.data, sel]);
  const resources = useFetch(() => (sel ? api.shelterResources(sel) : Promise.resolve([])), [sel]);
  const shelter = shelters.data?.find((s) => s.id === sel);
  const remove = async () => {
    try { dlg.kind === 'delShelter' ? await api.deleteShelter(dlg.id) : await api.deleteResource(dlg.id); toast.success('Deleted'); setDlg(null); dlg.kind === 'delShelter' ? shelters.reload(true) : resources.reload(true); } catch (e) { toast.error(parseError(e).message); }
  };
  return (
    <>
      <PageHeader title="Shelters & resources" subtitle="Keep quantities current so people see accurate availability." action={<button className="btn btn-wc" onClick={() => setDlg({ kind: 'shelter' })}><Plus size={16} />Add shelter</button>} />
      {shelters.error ? <ErrorState message={shelters.error} onRetry={shelters.reload} /> : shelters.loading ? <CardSkeletons n={1} /> : !shelters.data.length ? <EmptyState icon="Home" title="Add your first shelter" text="Shelter details and resources are published on the public pages." action={<button className="btn btn-wc" onClick={() => setDlg({ kind: 'shelter' })}>Add shelter</button>} /> : <>
        <div className="tabs">{shelters.data.map((s) => <button key={s.id} className={sel === s.id ? 'on' : ''} onClick={() => setSel(s.id)}>{s.name}</button>)}</div>
        {shelter && <div className="wc-card mb-3"><div className="d-flex justify-content-between flex-wrap gap-2"><div><h2 className="h5">{shelter.name}</h2><div className="text-muted small">{shelter.address}, {shelter.city} · {shelter.capacityAvailable} of {shelter.capacityTotal} beds free · updated {fmtDate(shelter.updatedAt)}</div>
          <div className="d-flex gap-1 flex-wrap mt-2">{shelter.facilities.map((f) => <span className="badge-wc" key={f}>{f}</span>)}</div></div>
          <div className="d-flex gap-2 align-self-start"><button className="btn btn-sm btn-outline-secondary" onClick={() => setDlg({ kind: 'shelter', initial: shelter })}><Edit3 size={14} />Edit</button>
            <button className="btn btn-sm btn-outline-danger" aria-label="Delete shelter" onClick={() => setDlg({ kind: 'delShelter', id: shelter.id })}><Trash2 size={14} /></button></div></div></div>}
        <div className="wc-card"><div className="d-flex justify-content-between align-items-center mb-3"><h2 className="h5 mb-0">Resource inventory</h2><button className="btn btn-sm btn-teal" onClick={() => setDlg({ kind: 'resource' })}><Plus size={14} />Publish resource</button></div>
          {resources.loading ? <p className="text-muted">Loading…</p> : !resources.data?.length ? <EmptyState icon="PackageOpen" title="No resources published" text="Add blankets, meals, clothing or medical supplies." /> : (
            <div className="table-scroll"><table className="table-wc"><thead><tr><th>Item</th><th>Category</th><th>Quantity</th><th>Updated</th><th /></tr></thead><tbody>{resources.data.map((r) => (
              <tr key={r.id}><td className="fw-semibold">{r.name}</td><td><span className="badge-wc teal">{catLabel(r.category)}</span></td><td>{r.quantity} {r.unit}</td><td className="text-muted">{fmtDate(r.updatedAt)}</td>
                <td className="text-end text-nowrap"><button className="btn btn-sm btn-outline-secondary me-1" onClick={() => setDlg({ kind: 'resource', initial: r })}>Update</button><button className="btn btn-sm btn-outline-danger" aria-label={`Delete ${r.name}`} onClick={() => setDlg({ kind: 'delResource', id: r.id })}><Trash2 size={14} /></button></td></tr>))}</tbody></table></div>)}
        </div></>}
      {dlg?.kind === 'shelter' && <ShelterForm initial={dlg.initial} onClose={() => setDlg(null)} onSaved={() => { setDlg(null); shelters.reload(true); }} />}
      {dlg?.kind === 'resource' && <ResourceForm shelterId={sel} initial={dlg.initial} onClose={() => setDlg(null)} onSaved={() => { setDlg(null); resources.reload(true); }} />}
      {(dlg?.kind === 'delShelter' || dlg?.kind === 'delResource') && <ConfirmDialog danger title="Delete permanently?" message={dlg.kind === 'delShelter' ? 'This shelter and all of its resources will be removed from public listings.' : 'This item will be removed from public listings.'} confirmLabel="Delete" onClose={() => setDlg(null)} onConfirm={remove} />}
    </>
  );
}
