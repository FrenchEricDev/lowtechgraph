/*
 * What stops when the public supplies stop (C5): the mains, the grid, gas, the operator's network,
 * and what depends on them, so a reader sees on the canvas what still works. Shown while the
 * check's "if the mains stopped" box is ticked.
 *
 * A card stops when one of the inputs it needs arrives only from stopped cards. Inputs that are
 * alternatives (an input group: AC or DC) count as one need. A need nothing is linked to says
 * nothing: an unlinked card is not yet wrong, and is never greyed for it.
 * `nodes` are { id, sol } and `edges` { from, to, ios }, the adequacy graph's shapes.
 */
export function stoppedWithoutMains(nodes, edges, solById) {
  const solOf = new Map(nodes.map((n) => [n.id, solById[n.sol]]))
  const stopped = new Set(nodes.filter((n) => solOf.get(n.id)?.societal === 'supply').map((n) => n.id))
  if (!stopped.size) return stopped
  const into = new Map()
  for (const e of edges) (into.get(e.to) || into.set(e.to, []).get(e.to)).push(e)
  const needsOf = (s) => {
    const groups = (s.input_groups || []).map((g) => new Set(g))
    const grouped = new Set(groups.flatMap((g) => [...g]))
    return [...groups, ...(s.inputs || []).filter((i) => !grouped.has(i.io)).map((i) => new Set([i.io]))]
  }
  for (let changed = true; changed;) {
    changed = false
    for (const n of nodes) {
      const s = solOf.get(n.id)
      if (!s || stopped.has(n.id)) continue
      const links = into.get(n.id) || []
      const starved = needsOf(s).some((need) => {
        const feeding = links.filter((e) => (e.ios || []).some((io) => need.has(io)))
        return feeding.length > 0 && feeding.every((e) => stopped.has(e.from))
      })
      if (starved) { stopped.add(n.id); changed = true }
    }
  }
  return stopped
}
