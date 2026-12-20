export const CATEGORIES = [
  { value: 'shelter', label: 'Shelter', icon: 'Home', hint: 'A safe, heated place to stay' },
  { value: 'food', label: 'Food & water', icon: 'Soup', hint: 'Hot meals and drinking water' },
  { value: 'blankets', label: 'Blankets', icon: 'BedDouble', hint: 'Blankets and bedding' },
  { value: 'clothing', label: 'Warm clothing', icon: 'Shirt', hint: 'Jackets, thermals, shoes' },
  { value: 'medical', label: 'Medical help', icon: 'HeartPulse', hint: 'First aid and basic care' },
  { value: 'other', label: 'Other', icon: 'LifeBuoy', hint: 'Anything else winter-related' },
];
export const RESOURCE_CATEGORIES = ['food', 'water', 'blankets', 'clothing', 'medical', 'other'];
export const URGENCIES = [
  { value: 'low', label: 'Low' }, { value: 'medium', label: 'Medium' }, { value: 'high', label: 'High' }, { value: 'critical', label: 'Critical' },
];
export const STATUS_FLOW = ['Pending', 'Accepted', 'Assigned', 'In Progress', 'Completed'];
export const FACILITIES = ['Heating', 'Beds', 'Hot meals', 'Drinking water', 'First-aid corner', 'Showers', 'Women-only space', 'Pet friendly'];
export const catLabel = (v) => CATEGORIES.find((c) => c.value === v)?.label || (v ? v[0].toUpperCase() + v.slice(1) : '');
export const fmtDate = (iso) => (iso ? new Date(iso).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : '');
export const timeAgo = (iso) => {
  const s = Math.max(1, Math.floor((Date.now() - Date.parse(iso)) / 1000));
  if (s < 60) return 'just now'; if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`; return `${Math.floor(s / 86400)} d ago`;
};
export const DASH_PATH = { person: '/dashboard', org: '/org', volunteer: '/volunteer', admin: '/admin' };
