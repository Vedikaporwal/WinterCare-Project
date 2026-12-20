import { Link } from 'react-router-dom';
import { ArrowRight, HandHeart, ShieldCheck, MapPin, Users, Boxes, CheckCircle2, Snowflake } from 'lucide-react';
import { api } from '../services/api';
import { useFetch } from '../hooks';
import { CATEGORIES } from '../utils/constants';
import { Icon, Skeleton, DemoTag } from '../components/ui';
import { ShelterCard } from './Shelters';

function HeroArt() {
  // Original illustration: a warm window-lit shelter in a snowy landscape.
  return (
    <svg className="hero-art" viewBox="0 0 480 400" role="img" aria-label="Illustration of a warm lit shelter in a snowy night">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#17406f" /><stop offset="1" stopColor="#0f2f55" /></linearGradient>
        <radialGradient id="glow" cx=".5" cy=".5" r=".5"><stop offset="0" stopColor="#ffb85c" stopOpacity=".55" /><stop offset="1" stopColor="#ffb85c" stopOpacity="0" /></radialGradient>
      </defs>
      <rect width="480" height="400" rx="28" fill="url(#sky)" />
      {[[60, 50, 3], [120, 100, 2], [200, 40, 2.5], [300, 70, 3], [400, 45, 2], [430, 130, 2.5], [90, 160, 2], [350, 150, 2]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill="#fff" opacity=".8" />)}
      <path d="M0 300 Q120 255 240 285 T480 270 V400 H0Z" fill="#e9f2fb" /><path d="M0 335 Q160 300 300 330 T480 320 V400 H0Z" fill="#d4e4f4" />
      <circle cx="240" cy="255" r="120" fill="url(#glow)" />
      <path d="M150 290 V215 L240 150 L330 215 V290Z" fill="#0b2545" /><path d="M135 222 L240 138 L345 222" stroke="#f4f9ff" strokeWidth="14" strokeLinecap="round" fill="none" />
      <rect x="215" y="235" width="50" height="55" rx="6" fill="#ffb85c" /><rect x="170" y="225" width="30" height="30" rx="5" fill="#ffd18a" /><rect x="280" y="225" width="30" height="30" rx="5" fill="#ffd18a" />
      <rect x="295" y="165" width="22" height="40" fill="#13315c" /><path d="M306 150c-6-10 6-14 0-24" stroke="#bcd3ea" strokeWidth="4" fill="none" strokeLinecap="round" opacity=".8" />
      <g stroke="#7fe0e0" strokeWidth="3" strokeLinecap="round"><path d="M395 190v30M380 198l30 14M380 212l30-14" /></g>
    </svg>
  );
}

const STEPS = [
  { icon: 'FilePlus2', title: 'Ask for help', text: 'Choose what you need, share your area and how urgent it is.' },
  { icon: 'Building2', title: 'An organization responds', text: 'Shelters and NGOs review the request and accept it.' },
  { icon: 'HandHeart', title: 'A volunteer delivers', text: 'A nearby volunteer takes the delivery and updates progress.' },
  { icon: 'CheckCircle2', title: 'Track to completion', text: 'Follow every status change until help arrives.' },
];

export default function Landing() {
  const stats = useFetch(() => api.stats(), []);
  const shelters = useFetch(() => api.shelters(), []);
  const s = stats.data;
  const tiles = s && [[Boxes, 'Shelters listed', s.shelters], [Users, 'Active volunteers', s.volunteers], [CheckCircle2, 'Requests completed', s.requestsCompleted], [MapPin, 'Resource listings', s.resourceListings]];
  return (
    <>
      <section className="hero">
        <div className="container py-5"><div className="row align-items-center g-5 py-lg-4">
          <div className="col-lg-6">
            <span className="eyebrow"><ShieldCheck size={14} />Community coordination platform</span>
            <h1 className="mt-3 mb-3">No One Should Face Winter Alone.</h1>
            <p className="lead mb-4">Connecting communities with emergency shelters, warm clothing, food and essential winter support. Together, we make sure help reaches those who need it most.</p>
            <div className="d-flex gap-2 flex-wrap">
              <Link to="/register?role=person" className="btn btn-urgent btn-lg">Request Help <ArrowRight size={18} /></Link>
              <Link to="/register?role=volunteer" className="btn btn-ghost-light btn-lg"><HandHeart size={18} />Become a Volunteer</Link>
            </div>
            <p className="mt-4 mb-0 small" style={{ color: '#9fb7d3' }}>In immediate danger? Call your local emergency number (112 in India). WinterCare does not replace emergency services.</p>
          </div>
          <div className="col-lg-6"><HeroArt /></div>
        </div></div>
      </section>

      <section className="section pb-4"><div className="container">
        <div className="d-flex align-items-center gap-2 mb-3 flex-wrap"><h2 className="section-title mb-0">Platform at a glance</h2>
          {s?.containsDemoData && <span className="badge-wc warn">Live counts from this deployment, which includes sample demo data</span>}</div>
        <div className="row g-3 mt-1">{stats.loading ? [0, 1, 2, 3].map((i) => <div className="col-6 col-lg-3" key={i}><div className="wc-card"><Skeleton lines={2} /></div></div>)
          : tiles ? tiles.map(([I, l, n]) => (<div className="col-6 col-lg-3" key={l}><div className="wc-card stat-card"><div className="stat-icon"><I size={22} /></div><div><div className="num">{n}</div><div className="lbl">{l}</div></div></div></div>))
          : <div className="col-12 text-muted">Statistics are unavailable right now.</div>}</div>
      </div></section>

      <section className="section"><div className="container">
        <h2 className="section-title">How WinterCare works</h2><p className="section-sub">One request, four steps, full visibility.</p>
        <div className="row g-3 mt-2">{STEPS.map((st, i) => (
          <div className="col-md-6 col-lg-3" key={st.title}><div className="wc-card hover"><div className="step-num mb-3">{i + 1}</div><h3 className="h5">{st.title}</h3><p className="text-muted mb-0">{st.text}</p></div></div>))}</div>
      </div></section>

      <section className="section alt"><div className="container">
        <h2 className="section-title">What help can you ask for?</h2><p className="section-sub">Six categories covering the most common winter emergencies.</p>
        <div className="row g-3 mt-2">{CATEGORIES.map((c) => (
          <div className="col-md-6 col-lg-4" key={c.value}><Link to="/register?role=person" className="wc-card hover cat-tile d-flex" style={{ color: 'inherit' }}>
            <div className="stat-icon"><Icon name={c.icon} size={22} /></div><div><strong>{c.label}</strong><div className="text-muted small">{c.hint}</div></div></Link></div>))}</div>
      </div></section>

      <section className="section"><div className="container">
        <div className="d-flex justify-content-between align-items-end flex-wrap gap-2"><div><h2 className="section-title">Featured shelters & organizations</h2>
          <p className="section-sub mb-0">Availability is reported by each organization. Only organizations marked “Verified” have been reviewed by a WinterCare admin.</p></div>
          <Link to="/shelters" className="btn btn-outline-secondary">View all shelters</Link></div>
        <div className="row g-3 mt-2">{shelters.loading ? [0, 1, 2].map((i) => <div className="col-lg-4" key={i}><div className="wc-card"><Skeleton lines={4} /></div></div>)
          : (shelters.data || []).slice(0, 3).map((sh) => <div className="col-md-6 col-lg-4" key={sh.id}><ShelterCard s={sh} /></div>)}
          {!shelters.loading && !(shelters.data || []).length && <div className="col-12 text-muted">No shelters have been published yet.</div>}</div>
      </div></section>

      <section className="section pt-0"><div className="container"><div className="cta-band text-center">
        <Snowflake size={36} className="mb-2" /><h2 className="section-title">Your hour can warm someone's night</h2>
        <p className="mb-4" style={{ color: '#d5f3f3', maxWidth: 560, marginInline: 'auto' }}>Volunteers pick up and deliver blankets, meals and clothing from partner shelters to people nearby.</p>
        <Link to="/register?role=volunteer" className="btn btn-lg" style={{ background: '#fff', color: 'var(--navy)' }}>Join as a volunteer <ArrowRight size={18} /></Link>
      </div></div></section>

      <section className="section alt"><div className="container"><div className="row g-4 align-items-center">
        <div className="col-lg-6"><h2 className="section-title">Community impact, measured honestly</h2>
          <p className="section-sub">We only show numbers computed from real records on the platform. During this demo, seeded records are labelled <DemoTag /> so nothing sample is ever presented as real impact.</p></div>
        <div className="col-lg-6"><div className="wc-card"><ul className="list-unstyled mb-0 d-grid gap-3">
          {['Exact locations and phone numbers are visible only to the people involved in a request', 'Every status change is recorded in an audit log', 'Accounts and organizations can be reviewed and suspended by admins'].map((t) => (
            <li key={t} className="d-flex gap-2"><ShieldCheck size={20} className="text-success flex-shrink-0" />{t}</li>))}</ul></div></div>
      </div></div></section>
    </>
  );
}
