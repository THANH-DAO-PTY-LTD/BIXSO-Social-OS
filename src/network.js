// Social OS: members, connections and a trust ledger. Trust moves up only on an
// independent, scoped receipt from a verified issuer. Entries are never edited;
// a revoked receipt adds a reversing entry. Every function returns a new network.
import { createHash, randomUUID } from 'node:crypto'

export const RECEIPT_POINTS = Object.freeze({ basic: 10, intermediate: 20, advanced: 30 })
export const PENALTIES = Object.freeze({ spam: -30, misinformation: -50, plagiarism: -100, manipulation: -200 })
export const TIERS = Object.freeze([['Platinum', 85], ['Gold', 60], ['Silver', 30], ['Bronze', 0]])
export const DAILY_CAP = Object.freeze({ Bronze: 30, Silver: 50, Gold: 75, Platinum: 100 })

export function socialError(code, message) {
  return Object.assign(new Error(message), { code })
}

const stamp = (at) => new Date(at ?? Date.now()).toISOString()
const clean = (v, max = 1000) => String(v ?? '').trim().slice(0, max)

export function createNetwork({ admins = [] } = {}) {
  if (!admins.length) throw socialError('ADMIN_REQUIRED', 'Name at least one admin who can verify experts')
  return { format: 'social-os/network@1', admins: [...admins], members: {}, connections: [], receipts: [], ledger: [] }
}

function member(net, id) {
  const m = net.members[id]
  if (!m) throw socialError('MEMBER_NOT_FOUND', `No member ${id}`)
  return m
}

const isAdmin = (net, who) => net.admins.includes(who)

export function addMember(net, { id, name }) {
  const key = clean(id, 80)
  if (!/^[a-z0-9][a-z0-9._-]*$/i.test(key)) throw socialError('ID_INVALID', 'Member ids use letters, numbers, dot, dash and underscore')
  if (net.members[key]) throw socialError('MEMBER_EXISTS', `${key} is already a member`)
  return { ...net, members: { ...net.members, [key]: { id: key, name: clean(name || key, 120), verifiedExpert: false } } }
}

export function verifyExpert(net, id, { as, evidence }) {
  if (!isAdmin(net, as)) throw socialError('ADMIN_ONLY', 'Only an admin can verify an expert')
  if (!clean(evidence)) throw socialError('EVIDENCE_REQUIRED', 'Record what the verification was based on')
  member(net, id)
  return { ...net, members: { ...net.members, [id]: { ...net.members[id], verifiedExpert: true, verification: { by: as, evidence: clean(evidence), at: stamp() } } } }
}

// ---- connections -------------------------------------------------------------

const pair = (a, b) => (a < b ? [a, b] : [b, a])

export function requestConnection(net, from, to, at) {
  member(net, from); member(net, to)
  if (from === to) throw socialError('SELF_CONNECTION', 'A member cannot connect to themselves')
  const [a, b] = pair(from, to)
  const existing = net.connections.find((c) => c.a === a && c.b === b && c.status !== 'declined')
  if (existing) throw socialError('CONNECTION_EXISTS', `Already ${existing.status}`)
  const c = { id: `c${net.connections.length + 1}`, a, b, from, to, status: 'pending', requestedAt: stamp(at) }
  return { ...net, connections: [...net.connections, c] }
}

export function respondConnection(net, connectionId, decision, { as, at } = {}) {
  const c = net.connections.find((x) => x.id === connectionId)
  if (!c) throw socialError('CONNECTION_NOT_FOUND', `No connection ${connectionId}`)
  if (as !== c.to) throw socialError('RECIPIENT_ONLY', `Only ${c.to} can answer this request`)
  if (c.status !== 'pending') throw socialError('ALREADY_ANSWERED', `This request is ${c.status}`)
  if (!['accept', 'decline'].includes(decision)) throw socialError('DECISION_INVALID', 'Use accept or decline')
  const next = { ...c, status: decision === 'accept' ? 'accepted' : 'declined', answeredAt: stamp(at) }
  return { ...net, connections: net.connections.map((x) => (x.id === c.id ? next : x)) }
}

export function neighbours(net, id) {
  return net.connections.filter((c) => c.status === 'accepted' && (c.a === id || c.b === id)).map((c) => (c.a === id ? c.b : c.a))
}

// Shortest chain of accepted connections, for a warm introduction.
export function introductionPath(net, from, to) {
  member(net, from); member(net, to)
  const prev = new Map([[from, null]])
  const queue = [from]
  while (queue.length) {
    const cur = queue.shift()
    if (cur === to) break
    for (const n of neighbours(net, cur).sort()) if (!prev.has(n)) { prev.set(n, cur); queue.push(n) }
  }
  if (!prev.has(to)) return null
  const path = []
  for (let cur = to; cur !== null; cur = prev.get(cur)) path.unshift(cur)
  return path
}

// ---- trust ledger ------------------------------------------------------------

function append(net, entry) {
  const prev = net.ledger.at(-1)?.hash || 'genesis'
  const body = { seq: net.ledger.length + 1, ...entry }
  return [...net.ledger, { ...body, prev, hash: createHash('sha256').update(prev + JSON.stringify(body)).digest('hex') }]
}

export function verifyLedger(net) {
  let prev = 'genesis'
  for (const e of net.ledger) {
    const { prev: p, hash, ...body } = e
    if (p !== prev || createHash('sha256').update(prev + JSON.stringify(body)).digest('hex') !== hash) return false
    prev = hash
  }
  return true
}

export function balance(net, id) {
  return net.ledger.filter((e) => e.member === id).reduce((s, e) => s + e.points, 0)
}

export function trust(net, id) {
  member(net, id)
  const score = Math.max(0, Math.min(100, balance(net, id)))
  return { score, tier: TIERS.find(([, min]) => score >= min)[0] }
}

const dayKey = (at, offsetMinutes = 600) => new Date(new Date(at).getTime() + offsetMinutes * 60000).toISOString().slice(0, 10)

function earnedOn(net, id, day) {
  return net.ledger.filter((e) => e.member === id && e.points > 0 && dayKey(e.at) === day).reduce((s, e) => s + e.points, 0)
}

export function issueReceipt(net, { subject, issuer, scope, evidence, outcome, level = 'basic', sourceEventId, at }) {
  const fields = { scope: clean(scope, 600), evidence: clean(evidence, 2000), outcome: clean(outcome, 1200), sourceEventId: clean(sourceEventId, 180) }
  if (Object.values(fields).some((v) => !v)) throw socialError('RECEIPT_FIELDS_REQUIRED', 'A receipt needs scope, evidence, outcome and the event it is about')
  if (!RECEIPT_POINTS[level]) throw socialError('LEVEL_INVALID', `Use ${Object.keys(RECEIPT_POINTS).join(', ')}`)
  member(net, subject)
  const by = member(net, issuer)
  if (subject === issuer) throw socialError('INDEPENDENCE_REQUIRED', 'Nobody can issue a receipt for their own work')
  if (!by.verifiedExpert && !isAdmin(net, issuer)) throw socialError('VERIFIED_ISSUER_REQUIRED', 'Only a verified expert or an admin can issue a receipt')
  const dup = net.receipts.find((r) => r.issuer === issuer && r.subject === subject && r.sourceEventId === fields.sourceEventId)
  if (dup) return { net, receipt: dup, applied: dup.points }

  const when = stamp(at)
  // The cap follows the tier the member held at the start of the day, so
  // climbing a tier mid-day does not open more room the same day.
  const today = earnedOn(net, subject, dayKey(when))
  const startScore = Math.max(0, Math.min(100, balance(net, subject) - today))
  const tier = TIERS.find(([, min]) => startScore >= min)[0]
  const room = Math.max(0, DAILY_CAP[tier] - today)
  const points = Math.min(RECEIPT_POINTS[level], room)
  const receipt = { id: randomUUID(), subject, issuer, level, ...fields, points, at: when, revoked: null }
  let next = { ...net, receipts: [...net.receipts, receipt] }
  if (points > 0) next = { ...next, ledger: append(next, { member: subject, points, reason: `receipt:${level}`, receiptId: receipt.id, by: issuer, at: when }) }
  return { net: next, receipt, applied: points, capped: points < RECEIPT_POINTS[level] }
}

export function revokeReceipt(net, receiptId, { as, reason, at }) {
  const r = net.receipts.find((x) => x.id === receiptId)
  if (!r) throw socialError('RECEIPT_NOT_FOUND', `No receipt ${receiptId}`)
  if (as !== r.issuer && !isAdmin(net, as)) throw socialError('ISSUER_OR_ADMIN_ONLY', 'Only the issuer or an admin can revoke a receipt')
  if (r.revoked) throw socialError('ALREADY_REVOKED', 'This receipt is already revoked')
  if (!clean(reason)) throw socialError('REASON_REQUIRED', 'Say why the receipt is revoked')
  const when = stamp(at)
  const receipts = net.receipts.map((x) => (x.id === r.id ? { ...x, revoked: { by: as, reason: clean(reason), at: when } } : x))
  const next = { ...net, receipts }
  if (!r.points) return next
  return { ...next, ledger: append(next, { member: r.subject, points: -r.points, reason: 'receipt_revoked', receiptId: r.id, by: as, note: clean(reason), at: when }) }
}

export function penalise(net, id, kind, { as, note, at }) {
  if (!isAdmin(net, as)) throw socialError('ADMIN_ONLY', 'Only an admin can apply a penalty')
  if (!PENALTIES[kind]) throw socialError('PENALTY_INVALID', `Use ${Object.keys(PENALTIES).join(', ')}`)
  if (!clean(note)) throw socialError('REASON_REQUIRED', 'Record what happened')
  member(net, id)
  return { ...net, ledger: append(net, { member: id, points: PENALTIES[kind], reason: `penalty:${kind}`, by: as, note: clean(note), at: stamp(at) }) }
}

export function explain(net, id) {
  return net.ledger.filter((e) => e.member === id).map((e) => `${e.points > 0 ? '+' : ''}${e.points} ${e.reason} by ${e.by}${e.note ? ` (${e.note})` : ''}`)
}
