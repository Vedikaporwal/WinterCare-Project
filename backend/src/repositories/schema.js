// Single source of truth for tables + global secondary indexes (GSIs).
// Every table has partition key `id` (S). GSIs use `createdAt` as sort key so lists come back ordered.
// Normal app operations use get-by-id or GSI queries; only admin dashboards use Scan.
export const TABLES = {
  users: ['email', 'role'],
  organizations: ['ownerId'],
  shelters: ['orgId', 'city'],
  resources: ['shelterId'],
  requests: ['userId', 'status', 'volunteerId', 'orgId'],
  assignments: ['volunteerId', 'requestId'],
  notifications: ['userId'],
  auditLogs: ['entityId'],
};
export const indexName = (field) => `${field}-index`;
