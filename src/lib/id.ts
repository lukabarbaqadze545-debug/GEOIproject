/** Collision-resistant, sortable-ish ids that work without crypto.randomUUID. */

let counter = Math.floor(Math.random() * 0xffff);

export function createId(prefix = ''): string {
  counter = (counter + 1) & 0xffff;
  const time = Date.now().toString(36);
  const rand = Math.floor(Math.random() * 0xffffff).toString(36);
  const seq = counter.toString(36).padStart(4, '0');
  const id = `${time}${seq}${rand}`;
  return prefix ? `${prefix}_${id}` : id;
}

export function nowStamp(): { createdAt: number; updatedAt: number } {
  const t = Date.now();
  return { createdAt: t, updatedAt: t };
}
