import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Circle, Clock, MapPin, Phone, Truck, X } from 'lucide-react';
import { api, parseError } from '../services/api';
import { useToast } from '../context/ToastContext';
import { ConfirmDialog, Modal, StatusBadge, UrgencyBadge, DemoTag, Field } from './ui';
import { STATUS_FLOW, catLabel, fmtDate, timeAgo } from '../utils/constants';

export function Timeline({ request }) {
  const done = request.statusHistory || [];
  const closed = ['Cancelled', 'Rejected'].includes(request.status);
  const reached = new Set(done.map((h) => h.status));
  const future = closed ? [] : STATUS_FLOW.filter((s) => !reached.has(s));
  return (
    <ol className="timeline" aria-label="Request timeline">
      {done.map((h, i) => (
        <li key={i}><span className="dot"><Check size={12} /></span><strong>{h.status}</strong>
          <small>{fmtDate(h.at)}{h.note ? ` · ${h.note}` : ''}</small></li>))}
      {future.map((s) => <li key={s} className="future"><span className="dot"><Circle size={8} /></span>{s}</li>)}
    </ol>
  );
}
export function StepBar({ status }) {
  const idx = STATUS_FLOW.indexOf(status);
  return <div className="progress-steps" aria-label={`Progress: ${status}`}>{STATUS_FLOW.map((s, i) => <span key={s} className={i <= idx ? 'on' : ''} />)}</div>;
}

export function RequestSummary({ r, to, children, showSteps }) {
  return (
    <div className="wc-card req-card hover">
      <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
        <div className="d-flex gap-2 flex-wrap align-items-center"><h3 className="h6 mb-0">{catLabel(r.category)}</h3><UrgencyBadge urgency={r.urgency} />{r.isDemo && <DemoTag />}</div>
        <StatusBadge status={r.status} />
      </div>
      <p className="mb-2" style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{r.description}</p>
      {showSteps && !['Cancelled', 'Rejected'].includes(r.status) && <div className="mb-2"><StepBar status={r.status} /></div>}
      <div className="meta"><span className="d-inline-flex gap-1 align-items-center"><MapPin size={14} />{r.city}</span><span className="d-inline-flex gap-1 align-items-center"><Clock size={14} />{timeAgo(r.createdAt)}</span>{r.peopleCount > 1 && <span>{r.peopleCount} people</span>}</div>
      <div className="d-flex gap-2 flex-wrap mt-3">{to && <Link to={to} className="btn btn-sm btn-outline-secondary">View details</Link>}{children}</div>
    </div>
  );
}

/** Role-aware action buttons. The server re-checks every rule, this only decides what to offer. */
export function RequestActions({ r, user, onChanged, compact }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [dlg, setDlg] = useState(null);
  const [reason, setReason] = useState(''); const [reasonErr, setReasonErr] = useState('');
  const [vols, setVols] = useState(null); const [volId, setVolId] = useState('');

  const run = async (fn, msg) => {
    setBusy(true);
    try { await fn(); toast.success(msg); setDlg(null); onChanged?.(); } catch (e) { toast.error(parseError(e).message); onChanged?.(); setDlg(null); } finally { setBusy(false); }
  };
  const ownOrg = user.role === 'org' && r.orgId === user.orgId;
  const mineVol = user.role === 'volunteer' && r.volunteerId === user.id;
  const btn = compact ? 'btn btn-sm' : 'btn';
  const out = [];

  if (user.role === 'person' && r.status === 'Pending') out.push(<button key="c" className={`${btn} btn-outline-danger`} onClick={() => setDlg('cancel')}><X size={16} />Cancel request</button>);
  if (user.role === 'org' && r.status === 'Pending') {
    out.push(<button key="a" className={`${btn} btn-teal`} disabled={busy} onClick={() => run(() => api.accept(r.id), 'Request accepted')}>Accept</button>);
    out.push(<button key="r" className={`${btn} btn-outline-danger`} onClick={() => setDlg('reject')}>Decline</button>);
  }
  if (ownOrg && r.status === 'Accepted') {
    out.push(<button key="as" className={`${btn} btn-wc`} onClick={() => { setDlg('assign'); if (!vols) api.orgVolunteers().then(setVols).catch(() => setVols([])); }}>Assign volunteer</button>);
    out.push(<button key="ip" className={`${btn} btn-outline-secondary`} disabled={busy} onClick={() => run(() => api.progress(r.id, { status: 'In Progress' }), 'Marked in progress')}>Start (we deliver)</button>);
  }
  if (ownOrg && r.status === 'Assigned') out.push(<button key="ip2" className={`${btn} btn-outline-secondary`} disabled={busy} onClick={() => run(() => api.progress(r.id, { status: 'In Progress' }), 'Marked in progress')}>Mark in progress</button>);
  if ((ownOrg || mineVol) && r.status === 'In Progress') out.push(<button key="done" className={`${btn} btn-teal`} onClick={() => setDlg('complete')}><Check size={16} />Mark completed</button>);
  if (user.role === 'volunteer' && r.status === 'Accepted') out.push(<button key="cl" className={`${btn} btn-wc`} disabled={busy} onClick={() => run(() => api.claim(r.id), 'Assignment accepted. Pickup details are now visible.')}><Truck size={16} />Accept assignment</button>);
  if (mineVol && r.status === 'Assigned') out.push(<button key="st" className={`${btn} btn-wc`} disabled={busy} onClick={() => run(() => api.progress(r.id, { status: 'In Progress' }), 'Delivery started')}><Truck size={16} />Start delivery</button>);

  return (
    <>
      {out}
      {dlg === 'cancel' && <ConfirmDialog danger title="Cancel this request?" message="Organizations will no longer see it. You can submit a new request at any time." confirmLabel="Yes, cancel request" busy={busy} onClose={() => setDlg(null)} onConfirm={() => run(() => api.cancelRequest(r.id), 'Request cancelled')} />}
      {dlg === 'complete' && <ConfirmDialog title="Mark as completed?" message="This tells the requester that help has been delivered." confirmLabel="Mark completed" busy={busy} onClose={() => setDlg(null)} onConfirm={() => run(() => api.progress(r.id, { status: 'Completed' }), 'Marked completed. Thank you!')} />}
      {dlg === 'reject' && (
        <Modal title="Decline this request" onClose={() => setDlg(null)} footer={<><button className="btn btn-outline-secondary" onClick={() => setDlg(null)}>Back</button>
          <button className="btn btn-danger" disabled={busy} onClick={() => { if (reason.trim().length < 5) return setReasonErr('Please give a reason (at least 5 characters).'); run(() => api.reject(r.id, reason.trim()), 'Request declined'); }}>Decline request</button></>}>
          <Field label="Reason (shared with the requester)" id="reason" error={reasonErr}><textarea id="reason" rows={3} className="form-control" value={reason} onChange={(e) => { setReason(e.target.value); setReasonErr(''); }} placeholder="e.g. Outside our service area. Try Valley Care Society." /></Field>
        </Modal>)}
      {dlg === 'assign' && (
        <Modal title="Assign a volunteer" onClose={() => setDlg(null)} footer={<><button className="btn btn-outline-secondary" onClick={() => setDlg(null)}>Back</button>
          <button className="btn btn-wc" disabled={!volId || busy} onClick={() => run(() => api.assign(r.id, volId), 'Volunteer assigned')}>Assign</button></>}>
          {!vols ? <p className="text-muted">Loading volunteers…</p> : !vols.length ? <p className="mb-0">No volunteers are available right now. Accepted requests also appear on the volunteer opportunities board, so a volunteer can claim it.</p> : (
            <Field label="Available volunteers" id="vol"><select id="vol" className="form-select" value={volId} onChange={(e) => setVolId(e.target.value)}><option value="">Select a volunteer</option>
              {vols.map((v) => <option key={v.id} value={v.id}>{v.name} · {v.city}{v.city?.toLowerCase() === r.city?.toLowerCase() ? ' (same city)' : ''}</option>)}</select></Field>)}
        </Modal>)}
    </>
  );
}

export const InfoRow = ({ icon: I, label, children }) => (
  <div className="d-flex gap-2 mb-2"><I size={18} className="text-muted flex-shrink-0 mt-1" /><div><div className="small text-muted">{label}</div><div>{children}</div></div></div>
);
export { Phone };
