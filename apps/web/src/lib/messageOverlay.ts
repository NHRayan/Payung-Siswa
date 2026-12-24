// Author: Nahid Hasan Rayan (NHR)
// Merge a faculty's message overlay over the base messages.

export type Tree = { [k: string]: unknown }
export const isTree = (x: unknown): x is Tree => typeof x === 'object' && x !== null && !Array.isArray(x)

/** Deep merge: overlay objects merge, overlay strings and arrays replace. */
export function overlay(base: Tree, over: Tree): Tree {
  const out: Tree = { ...base }
  for (const [k, v] of Object.entries(over)) out[k] = isTree(v) && isTree(base[k]) ? overlay(base[k] as Tree, v) : v
  return out
}

