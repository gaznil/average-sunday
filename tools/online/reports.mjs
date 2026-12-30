// Three people on three connections are needed before somebody has to leave a room: node tools/online/reports.mjs
import assert from 'node:assert/strict'
import {emptyPolicy, moderate, removed, blocked} from '../../server/moderation.ts'
const now = 1e6, who = (id, network, joined = 0) => ({id, network, joined})
const target = who('t', 'nt')
let p = emptyPolicy()
for (const id of ['a', 'b', 'c', 'd']) assert.equal(moderate(p, who(id, 'same'), target, true, now), false)
assert.equal(moderate(p, who('e', 'second'), target, true, now), false)
assert.equal(moderate(p, who('f', 'second'), target, true, now), false)
assert(!removed(p, target), 'one person with many browsers on two connections')
assert(blocked(p, 'a', 't'), 'a report still hides the two from each other')
assert.equal(moderate(p, who('g', 'third', now - 1000), target, true, now), false, 'just joined')
assert.equal(moderate(p, who('h', 'third'), target, true, now), true)
assert(removed(p, target))
console.log('Reports: one person cannot remove anybody, three can')
