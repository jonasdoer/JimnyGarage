import { seed, check, optionalLists } from './model.js'

// Nur die fachlichen Daten wandern zwischen Geräten.
export function shared(d) {
  const { rev, changed, ...copy } = JSON.parse(JSON.stringify(d))
  delete copy.settings.since
  delete copy.settings.lastBackup
  return copy
}
export function localize(snapshot, d) {
  return {
    ...snapshot,
    settings: {
      ...snapshot.settings,
      since: d.settings.since,
      ...(d.settings.lastBackup ? { lastBackup: d.settings.lastBackup } : {}),
    },
  }
}
const stringify = (x) =>
  JSON.stringify(x, (k, v) =>
    k === 'updated'
      ? undefined
      : v && typeof v === 'object' && !Array.isArray(v)
        ? Object.fromEntries(
            Object.keys(v)
              .sort()
              .map((key) => [key, v[key]]),
          )
        : v,
  )
export const equal = (a, b) => a === b || stringify(a) === stringify(b)
export function reconcile(base, local, remote, answers = new Map()) {
  base = base || shared(seed())
  const conflicts = []
  function choose(group, id, b, l, r) {
    if (equal(l, r) || equal(l, b)) return r
    if (equal(r, b)) return l
    const key = group + ':' + id
    if (!answers.has(key)) conflicts.push({ key, group, id, local: l, remote: r })
    return answers.get(key) === 'remote' ? r : l
  }
  const result = {}
  check(local.version === 3 && remote.version === 3, 'App auf beiden Geräten aktualisieren.')
  for (const group of new Set([...Object.keys(remote), ...Object.keys(local), ...Object.keys(base)])) {
    // Vergleiche ältere Sicherungen ohne die später hinzugekommenen Listen.
    const rowsFor = (data) => optionalLists.includes(group) ? data[group] ?? [] : data[group]
    const b = rowsFor(base), l = rowsFor(local), r = rowsFor(remote)
    if (Array.isArray(b)) {
      const [before, here, there] = [b, l, r].map((rows) => new Map(rows.map((row) => [row.id, row])))
      result[group] = [...new Set([...there.keys(), ...here.keys()])]
        .map((id) => choose(group, id, before.get(id), here.get(id), there.get(id)))
        .filter(Boolean)
    } else if (group === 'vehicle' || group === 'settings') {
      const entries = [...new Set([...Object.keys(l), ...Object.keys(r)])].map((id) => [
        id,
        choose(group, id, b[id], l[id], r[id]),
      ])
      result[group] = Object.fromEntries(entries.filter(([, v]) => v !== undefined))
    } else {
      const v = choose(group, '', b, l, r)
      if (v !== undefined) result[group] = v
    }
  }
  return { result, conflicts }
}
