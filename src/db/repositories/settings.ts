import { db } from '@/db/db';
import { makeSettings } from '@/domain/factories';
import type { Settings } from '@/domain/types';

/** Stored row merged over current defaults, so fields added by a later app
 *  release are never `undefined` for someone upgrading from an older build. */
function hydrate(stored: Settings | undefined): Settings {
  return stored ? { ...makeSettings(), ...stored, id: 'settings' } : makeSettings();
}

export const settingsRepo = {
  /**
   * Read-only. Returns defaults when no row has been written yet.
   *
   * This must never write: it is called from a Dexie live query, and Dexie runs
   * a live query's body inside a **read-only** transaction — a write there
   * throws `ReadOnlyError`. Creation lives in `ensure()`, which is called from
   * app bootstrap and from `update()`.
   */
  async get(): Promise<Settings> {
    return hydrate(await db.settings.get('settings'));
  },

  /** Returns the stored settings, writing the defaults row if it is missing. */
  async ensure(): Promise<Settings> {
    const existing = await db.settings.get('settings');
    if (existing) return hydrate(existing);
    const created = makeSettings();
    await db.settings.put(created);
    return created;
  },

  async update(patch: Partial<Settings>): Promise<Settings> {
    const current = await this.get();
    const next: Settings = { ...current, ...patch, id: 'settings', updatedAt: Date.now() };
    await db.settings.put(next);
    return next;
  },
};
