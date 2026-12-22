import axios from 'axios';

const TOKEN_KEY = 'wintercare_token';
export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

export const http = axios.create({ baseURL: import.meta.env.VITE_API_URL || '/api', timeout: 15000 });
http.interceptors.request.use((cfg) => {
  const t = tokenStore.get();
  if (t) cfg.headers.Authorization = `Bearer ${t}`;
  return cfg;
});
http.interceptors.response.use((r) => r, (err) => {
  // Expired / revoked session: drop the token and let AuthContext send the user to login.
  if (err.response?.status === 401 && tokenStore.get()) { tokenStore.clear(); window.dispatchEvent(new Event('wintercare:logout')); }
  return Promise.reject(err);
});

/** Turns any axios error into { message, fields } for friendly UI messages. */
export function parseError(err) {
  if (!err.response) return { message: 'Cannot reach the server. Check your connection and try again.', fields: {} };
  const d = err.response.data || {};
  const fields = {};
  (Array.isArray(d.details) ? d.details : []).forEach((x) => { if (x.field) fields[x.field] = x.message; });
  const nestedError = d.error && typeof d.error === 'object' ? d.error : null;
  const message = err.response.status === 404 && String(nestedError?.code) === '404'
    ? 'WinterCare API is not configured for this deployment. Set VITE_API_URL to the deployed API URL.'
    : typeof d.error === 'string' ? d.error
      : typeof nestedError?.message === 'string' ? nestedError.message
        : 'Something went wrong.';
  return { message, fields };
}

const get = (u, params) => http.get(u, { params }).then((r) => r.data);
const post = (u, b) => http.post(u, b).then((r) => r.data);
const put = (u, b) => http.put(u, b).then((r) => r.data);
const patch = (u, b) => http.patch(u, b).then((r) => r.data);
const del = (u) => http.delete(u).then((r) => r.data);

export const api = {
  health: () => get('/health'),
  stats: () => get('/public/stats'),
  shelters: (p) => get('/public/shelters', p),
  resources: (p) => get('/public/resources', p),
  contact: (b) => post('/public/contact', b),
  register: (b) => post('/auth/register', b),
  login: (b) => post('/auth/login', b),
  me: () => get('/auth/me'),
  updateMe: (b) => patch('/auth/me', b),
  notifications: () => get('/notifications'),
  readAllNotifications: () => post('/notifications/read-all'),
  // person
  createRequest: (b) => post('/requests', b),
  myRequests: () => get('/requests/mine'),
  request: (id) => get(`/requests/${id}`),
  cancelRequest: (id) => post(`/requests/${id}/cancel`),
  progress: (id, b) => post(`/requests/${id}/progress`, b),
  // org
  orgProfile: () => get('/org/profile'),
  updateOrgProfile: (b) => put('/org/profile', b),
  orgShelters: () => get('/org/shelters'),
  createShelter: (b) => post('/org/shelters', b),
  updateShelter: (id, b) => put(`/org/shelters/${id}`, b),
  deleteShelter: (id) => del(`/org/shelters/${id}`),
  shelterResources: (id) => get(`/org/shelters/${id}/resources`),
  createResource: (sid, b) => post(`/org/shelters/${sid}/resources`, b),
  updateResource: (id, b) => put(`/org/resources/${id}`, b),
  deleteResource: (id) => del(`/org/resources/${id}`),
  orgRequests: () => get('/org/requests'),
  orgVolunteers: () => get('/org/volunteers'),
  accept: (id) => post(`/org/requests/${id}/accept`),
  reject: (id, reason) => post(`/org/requests/${id}/reject`, { reason }),
  assign: (id, volunteerId) => post(`/org/requests/${id}/assign`, { volunteerId }),
  // volunteer
  opportunities: (all) => get('/volunteer/opportunities', all ? { all: 1 } : undefined),
  claim: (id) => post(`/volunteer/requests/${id}/claim`),
  assignments: () => get('/volunteer/assignments'),
  // admin
  adminOverview: () => get('/admin/overview'),
  adminUsers: () => get('/admin/users'),
  adminSetUser: (id, status) => patch(`/admin/users/${id}`, { status }),
  adminOrgs: () => get('/admin/organizations'),
  adminUpdateOrg: (id, b) => patch(`/admin/organizations/${id}`, b),
  adminRequests: () => get('/admin/requests'),
  adminAudit: () => get('/admin/audit'),
  adminSuspicious: () => get('/admin/suspicious'),
};
