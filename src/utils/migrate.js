import { lsGet, lsSet } from './storage.js';

/**
 * Copy data from an old browser-only account to a Firebase account with the same verified email.
 * Runs once per old account, never overwrites existing data and never deletes anything.
 */
export function migrateLegacyData(uid, email) {
  const old = lsGet('openshelf:users', []).find((u) => u.email === email?.toLowerCase());
  if (!old || lsGet(`openshelf:migrated:${old.id}`) || lsGet(`openshelf:data:${uid}`)) return;
  const data = lsGet(`openshelf:data:${old.id}`);
  if (data && lsSet(`openshelf:data:${uid}`, data)) lsSet(`openshelf:migrated:${old.id}`, uid);
}
