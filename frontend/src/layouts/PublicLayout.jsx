import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Snowflake, Menu, X, LayoutDashboard } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { DASH_PATH } from '../utils/constants';
import { api } from '../services/api';

export const Brand = ({ to = '/' }) => (<Link to={to} className="brand"><span className="brand-mark"><Snowflake size={20} /></span>WinterCare</Link>);

function Nav() {
  const [open, setOpen] = useState(false);
  const { user } = useAuth();
  const loc = useLocation();
  useEffect(() => setOpen(false), [loc.pathname]);
  const links = [['/about', 'About'], ['/how-it-works', 'How it works'], ['/shelters', 'Shelters'], ['/resources', 'Resources'], ['/contact', 'Support']];
  return (
    <header className={`wc-nav ${open ? 'open' : ''}`}>
      <div className="container inner">
        <Brand />
        <button className="btn-icon nav-toggle" aria-label="Toggle menu" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button>
        <nav className="nav-links" aria-label="Main">{links.map(([to, l]) => <NavLink key={to} to={to}>{l}</NavLink>)}</nav>
        <div className="nav-actions">
          {user ? <Link to={DASH_PATH[user.role]} className="btn btn-wc btn-sm"><LayoutDashboard size={16} />Dashboard</Link> : <>
            <Link to="/login" className="btn btn-sm btn-outline-secondary">Log in</Link>
            <Link to="/register" className="btn btn-sm btn-wc">Get started</Link></>}
        </div>
      </div>
    </header>
  );
}
function Footer() {
  return (
    <footer className="footer">
      <div className="container">
        <div className="row g-4">
          <div className="col-lg-5"><div className="brand mb-2" style={{ color: '#fff' }}><span className="brand-mark" style={{ background: 'rgba(255,255,255,.1)' }}><Snowflake size={20} /></span>WinterCare</div>
            <p style={{ maxWidth: 380 }}>No One Should Face Winter Alone. A community coordination platform connecting people with shelters, NGOs and volunteers.</p></div>
          <div className="col-6 col-lg-2"><h4>Platform</h4><Link to="/shelters">Shelters</Link><Link to="/resources">Resources</Link><Link to="/how-it-works">How it works</Link></div>
          <div className="col-6 col-lg-2"><h4>Get involved</h4><Link to="/register?role=volunteer">Volunteer</Link><Link to="/register?role=org">Register an NGO</Link><Link to="/contact">Support</Link></div>
          <div className="col-lg-3"><h4>Emergency?</h4><p style={{ fontSize: '.9rem' }}>WinterCare does not replace emergency services. In immediate danger call <strong style={{ color: '#fff' }}>112</strong> (India) or your local number.</p></div>
        </div>
        <hr style={{ borderColor: 'rgba(255,255,255,.15)' }} />
        <small>© {new Date().getFullYear()} WinterCare · Hackathon build. Availability data is self-reported by organizations unless marked verified.</small>
      </div>
    </footer>
  );
}
export default function PublicLayout() {
  const [mode, setMode] = useState(null);
  useEffect(() => { api.health().then(setMode).catch(() => {}); }, []);
  return (
    <>
      {mode && mode.database !== 'AWS DynamoDB' && <div className="demo-banner">Local demo mode: data is stored in a local file, AWS services are not connected.</div>}
      <Nav /><main><Outlet /></main><Footer />
    </>
  );
}
