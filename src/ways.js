/*
 * What is a way to meet a need, and what feeds the ways (A1-a, 2026-11-30). A public supply that every
 * other option of its sub-need takes in is not an alternative to them: the operator's network beside the
 * fibre box, the mobile router and the dish that all need it. It keeps its page, its place in the search
 * and in the builder's Grids/Mains menu; it leaves the comparison, the side list and the count of ways.
 * Mains water, electricity and gas stay: the other options of their needs are real alternatives.
 * Worked out from the catalogue, by the app (catalogue.js) and the static pages (prerender.mjs) alike.
 */
export function feedsTheWays(solutions) {
  const bySub = {}
  for (const s of solutions) (bySub[s.subfunction_id] ||= []).push(s)
  const out = new Set()
  for (const s of solutions) {
    if (s.societal !== 'supply') continue
    const gives = new Set((s.outputs || []).map((o) => o.io))
    const others = bySub[s.subfunction_id].filter((x) => x !== s)
    if (others.length && others.every((x) => (x.inputs || []).some((i) => gives.has(i.io)))) out.add(s.id)
  }
  return out
}
