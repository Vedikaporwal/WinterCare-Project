import { useState } from 'react';
import { Link, useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { parseError } from '../services/api';
import { DASH_PATH } from '../utils/constants';
import { Field } from '../components/ui';

const DEMOS = [['Person', 'person@wintercare.demo'], ['NGO', 'ngo@wintercare.demo'], ['Volunteer', 'volunteer@wintercare.demo'], ['Admin', 'admin@wintercare.demo']];

export function Login() {
  const { login } = useAuth(); const nav = useNavigate(); const loc = useLocation(); const toast = useToast();
  const [form, setForm] = useState({ email: '', password: '' });
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const [show, setShow] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try { const u = await login(form); toast.success(`Welcome back, ${u.name.split(' ')[0]}`); nav(loc.state?.from || DASH_PATH[u.role], { replace: true }); }
    catch (x) { setErr(parseError(x).message); } finally { setBusy(false); }
  };
  return (
    <div className="auth-wrap"><div className="auth-card">
      <h1 className="h3 fw-bold">Welcome back</h1><p className="text-muted">Log in to manage your requests and assignments.</p>
      {err && <div className="alert-box danger" role="alert">{err}</div>}
      <form onSubmit={submit} noValidate>
        <Field label="Email" id="email"><input id="email" type="email" autoComplete="email" className="form-control" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
        <Field label="Password" id="pw"><div className="input-group"><input id="pw" type={show ? 'text' : 'password'} autoComplete="current-password" className="form-control" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          <button type="button" className="btn btn-outline-secondary" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(!show)}>{show ? <EyeOff size={16} /> : <Eye size={16} />}</button></div></Field>
        <button className="btn btn-wc w-100 btn-lg" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
      </form>
      <p className="text-center mt-3 mb-0">New here? <Link to="/register">Create an account</Link></p>
      <div className="alert-box info mt-4 mb-0 flex-column gap-2"><div><strong>Demo accounts</strong> (password <code>Demo@1234</code>, local seed data only)</div>
        <div className="d-flex flex-wrap gap-1">{DEMOS.map(([l, em]) => <button type="button" key={em} className="btn btn-sm btn-outline-secondary" onClick={() => setForm({ email: em, password: 'Demo@1234' })}>{l}</button>)}</div></div>
    </div></div>
  );
}

export function Register() {
  const { register } = useAuth(); const nav = useNavigate(); const toast = useToast(); const [sp] = useSearchParams();
  const [form, setForm] = useState({ role: ['person', 'org', 'volunteer'].includes(sp.get('role')) ? sp.get('role') : 'person', name: '', email: '', password: '', phone: '', city: '', orgName: '' });
  const [errs, setErrs] = useState({}); const [top, setTop] = useState(''); const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault(); setErrs({}); setTop(''); setBusy(true);
    const body = { ...form }; Object.keys(body).forEach((k) => body[k] === '' && delete body[k]);
    try { const u = await register(body); toast.success('Account created. Welcome to WinterCare!'); nav(DASH_PATH[u.role], { replace: true }); }
    catch (x) { const p = parseError(x); setErrs(p.fields); setTop(p.message); } finally { setBusy(false); }
  };
  const roles = [['person', 'I need help'], ['volunteer', 'Volunteer'], ['org', 'NGO / Shelter']];
  return (
    <div className="auth-wrap"><div className="auth-card">
      <h1 className="h3 fw-bold">Create your account</h1><p className="text-muted">Choose how you want to use WinterCare.</p>
      <div className="role-pick mb-3" role="radiogroup" aria-label="Account type">{roles.map(([v, l]) => <button type="button" key={v} role="radio" aria-checked={form.role === v} className={form.role === v ? 'on' : ''} onClick={() => setForm({ ...form, role: v })}>{l}</button>)}</div>
      {top && <div className="alert-box danger" role="alert">{top}</div>}
      <form onSubmit={submit} noValidate>
        {form.role === 'org' && <Field label="Organization name" id="orgName" error={errs.orgName}><input id="orgName" className="form-control" value={form.orgName} onChange={set('orgName')} /></Field>}
        <Field label={form.role === 'org' ? 'Your name (administrator)' : 'Full name'} id="name" error={errs.name}><input id="name" className="form-control" autoComplete="name" value={form.name} onChange={set('name')} /></Field>
        <Field label="Email" id="remail" error={errs.email}><input id="remail" type="email" autoComplete="email" className="form-control" value={form.email} onChange={set('email')} /></Field>
        <Field label="Password" id="rpw" error={errs.password} hint="At least 8 characters, with a letter and a number."><input id="rpw" type="password" autoComplete="new-password" className="form-control" value={form.password} onChange={set('password')} /></Field>
        <div className="row"><div className="col-sm-6"><Field label="City" id="city" error={errs.city}><input id="city" className="form-control" placeholder={form.role === 'volunteer' ? 'Required' : 'Optional'} value={form.city} onChange={set('city')} /></Field></div>
          <div className="col-sm-6"><Field label="Phone (optional)" id="phone" error={errs.phone}><input id="phone" type="tel" className="form-control" value={form.phone} onChange={set('phone')} /></Field></div></div>
        <button className="btn btn-wc w-100 btn-lg" disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</button>
      </form>
      <p className="text-center mt-3 mb-0">Already registered? <Link to="/login">Log in</Link></p>
    </div></div>
  );
}
