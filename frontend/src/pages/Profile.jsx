import { useState } from 'react';
import { api, parseError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useFetch } from '../hooks';
import { Field, PageHeader } from '../components/ui';

function OrgProfileCard() {
  const toast = useToast();
  const { data } = useFetch(() => api.orgProfile(), []);
  const [f, setF] = useState(null); const [busy, setBusy] = useState(false); const [errs, setErrs] = useState({});
  const cur = f || (data && { name: data.name, description: data.description || '', contactEmail: data.contactEmail || '', contactPhone: data.contactPhone || '' });
  if (!cur) return null;
  const set = (k) => (e) => setF({ ...cur, [k]: e.target.value });
  const save = async (e) => { e.preventDefault(); setBusy(true); setErrs({}); try { await api.updateOrgProfile(cur); toast.success('Organization profile saved'); } catch (x) { const p = parseError(x); setErrs(p.fields); toast.error(p.message); } finally { setBusy(false); } };
  return (
    <form className="wc-card mt-3" onSubmit={save} noValidate><h2 className="h5">Organization profile</h2>
      <div className="mb-2">{data?.verified ? <span className="badge-wc ok">Verified by admin</span> : <span className="badge-wc muted">Not yet verified</span>}</div>
      <Field label="Organization name" id="on" error={errs.name}><input id="on" className="form-control" value={cur.name} onChange={set('name')} /></Field>
      <Field label="About" id="od" error={errs.description}><textarea id="od" rows={3} className="form-control" value={cur.description} onChange={set('description')} /></Field>
      <div className="row"><div className="col-md-6"><Field label="Public contact email" id="oe" error={errs.contactEmail}><input id="oe" className="form-control" value={cur.contactEmail} onChange={set('contactEmail')} /></Field></div>
        <div className="col-md-6"><Field label="Contact phone" id="op" error={errs.contactPhone}><input id="op" className="form-control" value={cur.contactPhone} onChange={set('contactPhone')} /></Field></div></div>
      <button className="btn btn-wc" disabled={busy}>Save organization</button></form>
  );
}

export default function Profile() {
  const { user, setUser } = useAuth(); const toast = useToast();
  const [f, setF] = useState({ name: user.name, phone: user.phone || '', city: user.city || '', skills: (user.skills || []).join(', '), available: user.available !== false });
  const [errs, setErrs] = useState({}); const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const save = async (e) => {
    e.preventDefault(); setBusy(true); setErrs({});
    const body = { name: f.name, phone: f.phone, city: f.city || undefined };
    if (user.role === 'volunteer') { body.skills = f.skills.split(',').map((s) => s.trim()).filter(Boolean); body.available = f.available; }
    try { const r = await api.updateMe(body); setUser(r.user); toast.success('Profile saved'); } catch (x) { const p = parseError(x); setErrs(p.fields); toast.error(p.message); } finally { setBusy(false); }
  };
  return (
    <>
      <PageHeader title="Profile & settings" subtitle={user.email} />
      <form className="wc-card" onSubmit={save} noValidate style={{ maxWidth: 720 }}><h2 className="h5">Your details</h2>
        <Field label="Full name" id="pn" error={errs.name}><input id="pn" className="form-control" value={f.name} onChange={set('name')} /></Field>
        <div className="row"><div className="col-md-6"><Field label="Phone" id="pp" error={errs.phone} hint="Never shown publicly."><input id="pp" className="form-control" value={f.phone} onChange={set('phone')} /></Field></div>
          <div className="col-md-6"><Field label="City" id="pc" error={errs.city}><input id="pc" className="form-control" value={f.city} onChange={set('city')} /></Field></div></div>
        {user.role === 'volunteer' && <><Field label="Skills (comma separated)" id="ps"><input id="ps" className="form-control" value={f.skills} onChange={set('skills')} /></Field>
          <div className="form-check form-switch mb-3"><input className="form-check-input" type="checkbox" role="switch" id="av" checked={f.available} onChange={(e) => setF({ ...f, available: e.target.checked })} /><label className="form-check-label" htmlFor="av">I am available for new assignments</label></div></>}
        <button className="btn btn-wc" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
      </form>
      {user.role === 'org' && <div style={{ maxWidth: 720 }}><OrgProfileCard /></div>}
    </>
  );
}
