import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, BedDouble, Circle, ClipboardCheck, FilePlus2, HeartPulse, HeartHandshake, Home, Inbox, Loader2, LifeBuoy, MapPinOff, PackageOpen, Shirt, ShieldCheck, Snowflake, Soup, Truck, X, Building2, HandHeart, CheckCircle2, ClipboardList } from 'lucide-react';
const Icons = { AlertTriangle, BedDouble, Circle, ClipboardCheck, FilePlus2, HeartPulse, HeartHandshake, Home, Inbox, LifeBuoy, MapPinOff, PackageOpen, Shirt, ShieldCheck, Snowflake, Soup, Truck, Building2, HandHeart, CheckCircle2, ClipboardList };

export const Icon = ({ name, ...p }) => { const C = Icons[name] || Icons.Circle; return <C {...p} />; };

export function Spinner({ label = 'Loading…' }) {
  return <div className="d-flex align-items-center gap-2 text-muted p-4" role="status"><Loader2 className="spin" size={18} />{label}</div>;
}
export const Skeleton = ({ lines = 3, height = 18 }) => (
  <div className="skeleton-group" aria-hidden="true">{Array.from({ length: lines }).map((_, i) => <div key={i} className="skeleton" style={{ height, width: `${100 - i * 12}%` }} />)}</div>
);
export const CardSkeletons = ({ n = 3 }) => (
  <div className="row g-3">{Array.from({ length: n }).map((_, i) => <div key={i} className="col-md-6 col-lg-4"><div className="wc-card"><Skeleton lines={4} /></div></div>)}</div>
);
export function EmptyState({ icon = 'Inbox', title, text, action }) {
  return (
    <div className="empty-state">
      <div className="empty-icon"><Icon name={icon} size={28} /></div>
      <h3>{title}</h3>{text && <p>{text}</p>}{action}
    </div>
  );
}
export const ErrorState = ({ message, onRetry }) => (
  <div className="alert-box danger" role="alert"><AlertTriangle size={18} /><div className="flex-grow-1">{message}</div>{onRetry && <button className="btn btn-sm btn-outline-secondary" onClick={() => onRetry()}>Try again</button>}</div>
);
export const PageHeader = ({ title, subtitle, action }) => (
  <div className="page-header"><div><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div>{action}</div>
);

const STATUS_STYLE = { Pending: 'warn', Accepted: 'info', Assigned: 'info', 'In Progress': 'teal', Completed: 'ok', Cancelled: 'muted', Rejected: 'danger' };
export const StatusBadge = ({ status }) => <span className={`badge-wc ${STATUS_STYLE[status] || 'muted'}`}>{status}</span>;
export const UrgencyBadge = ({ urgency }) => <span className={`badge-wc urgency-${urgency}`}>{urgency === 'critical' || urgency === 'high' ? <AlertTriangle size={12} /> : null}{urgency}</span>;
export const DemoTag = () => <span className="badge-wc muted" title="Seeded demonstration record">Demo data</span>;

export function Field({ label, error, hint, children, id }) {
  return (
    <div className="mb-3">
      <label htmlFor={id} className="form-label">{label}</label>
      {children}
      {hint && !error && <div className="form-text">{hint}</div>}
      {error && <div className="invalid-msg" role="alert">{error}</div>}
    </div>
  );
}

export function Modal({ title, children, onClose, footer }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [onClose]);
  return (
    <div className="wc-modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="wc-modal" role="dialog" aria-modal="true" aria-label={title}>
        <div className="wc-modal-head"><h3>{title}</h3><button className="btn-icon" aria-label="Close" onClick={onClose}><X size={18} /></button></div>
        <div className="wc-modal-body">{children}</div>
        {footer && <div className="wc-modal-foot">{footer}</div>}
      </div>
    </div>
  );
}
export function ConfirmDialog({ title, message, confirmLabel = 'Confirm', danger, busy, onConfirm, onClose }) {
  return (
    <Modal title={title} onClose={onClose} footer={<>
      <button className="btn btn-outline-secondary" onClick={onClose}>Keep as is</button>
      <button className={`btn ${danger ? 'btn-danger' : 'btn-wc'}`} disabled={busy} onClick={onConfirm}>{busy ? 'Working…' : confirmLabel}</button>
    </>}><p className="mb-0">{message}</p></Modal>
  );
}
export const Disclaimer = () => (
  <div className="alert-box warn" role="note">
    <AlertTriangle size={18} />
    <div><strong>WinterCare is a community coordination platform and does not replace emergency services.</strong> If someone is in immediate danger, call your local emergency number (112 in India) right away.</div>
  </div>
);
export { Link, Inbox };
