import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Bell, LogOut, Menu, LayoutDashboard, FilePlus2, ListChecks, Boxes, ClipboardList, HandHeart, Truck, Users, Building2, UserCog, Home } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Brand } from './PublicLayout';
import { api } from '../services/api';
import { timeAgo } from '../utils/constants';
import { Disclaimer } from '../components/ui';

const NAV = {
  person: [['/dashboard', 'Dashboard', LayoutDashboard], ['/request-assistance', 'Request help', FilePlus2], ['/requests', 'My requests', ListChecks], ['/shelters', 'Find shelters', Home]],
  org: [['/org', 'Dashboard', LayoutDashboard], ['/org/requests', 'Manage requests', ClipboardList], ['/org/resources', 'Shelters & resources', Boxes]],
  volunteer: [['/volunteer', 'Dashboard', LayoutDashboard], ['/volunteer/opportunities', 'Opportunities', HandHeart], ['/volunteer/assignments', 'My assignments', Truck]],
  admin: [['/admin', 'Overview', LayoutDashboard], ['/admin/users', 'Users', Users], ['/admin/organizations', 'Organizations', Building2]],
};
const ROLE_LABEL = { person: 'Requesting help', org: 'Organization', volunteer: 'Volunteer', admin: 'Administrator' };

function Bell_() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const ref = useRef();
  const load = () => api.notifications().then(setItems).catch(() => {});
  useEffect(() => { load(); const t = setInterval(load, 20000); return () => clearInterval(t); }, []);
  useEffect(() => { const h = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false); document.addEventListener('mousedown', h); return () => document.removeEventListener('mousedown', h); }, []);
  const unread = items.filter((n) => !n.read).length;
  return (
    <div className="bell" ref={ref}>
      <button className="btn-icon" aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`} onClick={() => { setOpen(!open); if (!open) load(); }}><Bell size={20} />{unread > 0 && <span className="dot">{unread}</span>}</button>
      {open && (
        <div className="notif-panel">
          <div className="d-flex justify-content-between align-items-center p-3 border-bottom"><strong>Notifications</strong>
            {unread > 0 && <button className="btn btn-sm btn-outline-secondary" onClick={() => api.readAllNotifications().then(load)}>Mark all read</button>}</div>
          {items.length === 0 ? <div className="p-4 text-center text-muted">You're all caught up.</div> : items.slice(0, 15).map((n) => (
            <div key={n.id} className={`notif-item ${n.read ? '' : 'unread'}`}>{n.message}<br /><small>{timeAgo(n.createdAt)}</small></div>))}
        </div>
      )}
    </div>
  );
}

export default function AppLayout() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const loc = useLocation(); const nav = useNavigate();
  useEffect(() => setOpen(false), [loc.pathname]);
  const links = [...NAV[user.role], ['/profile', 'Profile & settings', UserCog]];
  return (
    <div className="app-shell">
      {open && <div className="scrim" onClick={() => setOpen(false)} />}
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <Brand to="/" />
        <nav aria-label="Dashboard">{links.map(([to, label, Ico]) => (
          <NavLink key={to} to={to} end={['/org', '/volunteer', '/admin', '/dashboard'].includes(to)} className={({ isActive }) => `side-link ${isActive ? 'active' : ''}`}><Ico size={18} />{label}</NavLink>))}</nav>
        <div className="side-foot">
          <div className="side-user"><strong>{user.name}</strong>{ROLE_LABEL[user.role]}</div>
          <button className="side-link w-100 border-0 bg-transparent" onClick={() => { logout(); nav('/'); }}><LogOut size={18} />Log out</button>
        </div>
      </aside>
      <div className="app-main">
        <div className="topbar"><button className="btn-icon menu-btn" aria-label="Open menu" onClick={() => setOpen(true)}><Menu /></button><span className="d-none d-lg-block text-muted small">Signed in as {user.email}</span><Bell_ /></div>
        <div className="app-content">{user.role === 'person' && <Disclaimer />}<Outlet /></div>
      </div>
    </div>
  );
}
