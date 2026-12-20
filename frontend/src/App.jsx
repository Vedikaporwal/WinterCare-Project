import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import PublicLayout from './layouts/PublicLayout';
import AppLayout from './layouts/AppLayout';
import ProtectedRoute from './components/ProtectedRoute';
import { Spinner } from './components/ui';
import Landing from './pages/Landing';
import Shelters from './pages/Shelters';
import Resources from './pages/Resources';
import { Login, Register } from './pages/Auth';
import { About, HowItWorks, Contact } from './pages/Info';
import { PersonDashboard, RequestAssistance, MyRequests, RequestDetail } from './pages/PersonPages';
import { OrgDashboard, ManageRequests, ManageResources } from './pages/OrgPages';
import { VolunteerDashboard, Opportunities, MyAssignments } from './pages/VolunteerPages';
import Profile from './pages/Profile';
const A = (name) => lazy(() => import('./pages/AdminPages').then((m) => ({ default: m[name] })));
const AdminDashboard = A('AdminDashboard'), UserManagement = A('UserManagement'), OrgManagement = A('OrgManagement');

export default function App() {
  return (
    <Suspense fallback={<Spinner />}>
      <Routes>
        <Route element={<PublicLayout />}>
          <Route path="/" element={<Landing />} /><Route path="/about" element={<About />} /><Route path="/how-it-works" element={<HowItWorks />} />
          <Route path="/shelters" element={<Shelters />} /><Route path="/resources" element={<Resources />} /><Route path="/contact" element={<Contact />} />
          <Route path="/login" element={<Login />} /><Route path="/register" element={<Register />} />
        </Route>
        <Route element={<AppLayout wrap />}>
          <Route element={<ProtectedRoute roles={['person']} />}>
            <Route path="/dashboard" element={<PersonDashboard />} /><Route path="/request-assistance" element={<RequestAssistance />} /><Route path="/requests" element={<MyRequests />} />
          </Route>
          <Route element={<ProtectedRoute roles={['org']} />}>
            <Route path="/org" element={<OrgDashboard />} /><Route path="/org/requests" element={<ManageRequests />} /><Route path="/org/resources" element={<ManageResources />} />
          </Route>
          <Route element={<ProtectedRoute roles={['volunteer']} />}>
            <Route path="/volunteer" element={<VolunteerDashboard />} /><Route path="/volunteer/opportunities" element={<Opportunities />} /><Route path="/volunteer/assignments" element={<MyAssignments />} />
          </Route>
          <Route element={<ProtectedRoute roles={['admin']} />}>
            <Route path="/admin" element={<AdminDashboard />} /><Route path="/admin/users" element={<UserManagement />} /><Route path="/admin/organizations" element={<OrgManagement />} />
          </Route>
          <Route element={<ProtectedRoute />}><Route path="/requests/:id" element={<RequestDetail />} /><Route path="/profile" element={<Profile />} /></Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
