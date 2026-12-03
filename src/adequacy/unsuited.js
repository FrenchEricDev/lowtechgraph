/*
 * Links a card can take but should not, by where the resource comes from rather than what it is.
 * A solar diverter takes AC from an inverter, but never from the mains or a generator: its job is to send the
 * house's own surplus to the water heater, and grid power is what it avoids (Eric, 2026-12-02).
 * Such a link is not suggested; a reader who makes it anyway keeps it, with a warning on the card.
 * `warning` is the key of the card's text under ui.treeNode.
 */
export const UNSUITED_FEEDS = [
  { from: 'SOL-079', to: 'SOL-193', io: 'IO-03', warning: 'mainsOnDiverterWarning' },
  // The same with a backup generator: its fuel would heat the water (Eric, 2026-12-03).
  { from: 'SOL-083', to: 'SOL-193', io: 'IO-03', warning: 'generatorOnDiverterWarning' },
]

export const isUnsuitedFeed = (fromSol, toSol, io) =>
  UNSUITED_FEEDS.some((u) => u.from === fromSol && u.to === toSol && (io == null || u.io === io))

/*
 * The cards an unsuited link reaches: card id → warning key. `nodes` are { id, sol } and `edges`
 * { from, to, ios }, the shapes the adequacy graph uses. Direct links only: the mains feeding an
 * inverter that feeds the diverter is not this mistake.
 */
export function unsuitedFeedWarnings(nodes, edges) {
  const solOf = new Map(nodes.map((n) => [n.id, n.sol]))
  const flagged = new Map()
  for (const e of edges) {
    const u = UNSUITED_FEEDS.find((x) => x.from === solOf.get(e.from) && x.to === solOf.get(e.to)
      && (e.ios || []).includes(x.io))
    if (u) flagged.set(e.to, u.warning)
  }
  return flagged
}
