import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import * as s from '../src/network.js'

const code = (c) => (e) => e.code === c
const AT = '2026-12-01T01:00:00Z'

function circle() {
  let net = s.createNetwork({ admins: ['admin'] })
  for (const id of ['admin', 'an', 'bao', 'chi', 'dung']) net = s.addMember(net, { id })
  return s.verifyExpert(net, 'bao', { as: 'admin', evidence: 'Licensed accountant, register checked' })
}
const receipt = (net, extra = {}) => s.issueReceipt(net, { subject: 'an', issuer: 'bao', scope: 'GST setup', evidence: 'Reviewed the ledger export', outcome: 'Setup works', sourceEventId: 'evt-1', at: AT, ...extra })

test('connections need the recipient to answer', () => {
  let net = circle()
  assert.throws(() => s.requestConnection(net, 'an', 'an'), code('SELF_CONNECTION'))
  net = s.requestConnection(net, 'an', 'bao')
  assert.throws(() => s.requestConnection(net, 'bao', 'an'), code('CONNECTION_EXISTS'))
  assert.throws(() => s.respondConnection(net, 'c1', 'accept', { as: 'an' }), code('RECIPIENT_ONLY'))
  net = s.respondConnection(net, 'c1', 'accept', { as: 'bao' })
  assert.throws(() => s.respondConnection(net, 'c1', 'decline', { as: 'bao' }), code('ALREADY_ANSWERED'))
  assert.deepEqual(s.neighbours(net, 'an'), ['bao'])
})

test('introduction paths follow accepted connections only', () => {
  let net = circle()
  net = s.respondConnection(s.requestConnection(net, 'an', 'bao'), 'c1', 'accept', { as: 'bao' })
  net = s.respondConnection(s.requestConnection(net, 'bao', 'chi'), 'c2', 'accept', { as: 'chi' })
  net = s.requestConnection(net, 'chi', 'dung')
  assert.deepEqual(s.introductionPath(net, 'an', 'chi'), ['an', 'bao', 'chi'])
  assert.equal(s.introductionPath(net, 'an', 'dung'), null)
})

test('trust moves only on an independent receipt from a verified issuer', () => {
  const net = circle()
  assert.throws(() => receipt(net, { issuer: 'chi' }), code('VERIFIED_ISSUER_REQUIRED'))
  assert.throws(() => receipt(net, { subject: 'bao' }), code('INDEPENDENCE_REQUIRED'))
  assert.throws(() => receipt(net, { evidence: ' ' }), code('RECEIPT_FIELDS_REQUIRED'))
  const r = receipt(net, { level: 'intermediate' })
  assert.equal(r.applied, 20)
  assert.deepEqual(s.trust(r.net, 'an'), { score: 20, tier: 'Bronze' })
  const again = receipt(r.net, { level: 'intermediate' })
  assert.equal(again.net, r.net, 'the same event does not count twice')
})

test('the daily cap limits positive trust per day', () => {
  let net = circle()
  net = receipt(net, { level: 'advanced', sourceEventId: 'e1' }).net
  const second = receipt(net, { level: 'advanced', sourceEventId: 'e2' })
  assert.equal(second.applied, 0)
  assert.equal(second.capped, true)
  const tomorrow = receipt(second.net, { level: 'basic', sourceEventId: 'e3', at: '2026-12-02T01:00:00Z' })
  assert.equal(tomorrow.applied, 10)
})

test('revoking and penalties add entries; the ledger never changes in place', () => {
  const r = receipt(circle(), { level: 'basic' })
  assert.throws(() => s.revokeReceipt(r.net, r.receipt.id, { as: 'chi', reason: 'x' }), code('ISSUER_OR_ADMIN_ONLY'))
  let net = s.revokeReceipt(r.net, r.receipt.id, { as: 'bao', reason: 'Work was not the member\'s' })
  assert.equal(s.balance(net, 'an'), 0)
  assert.throws(() => s.penalise(net, 'an', 'spam', { as: 'bao', note: 'x' }), code('ADMIN_ONLY'))
  net = s.penalise(net, 'an', 'spam', { as: 'admin', note: 'Repeated ads' })
  assert.deepEqual(s.trust(net, 'an'), { score: 0, tier: 'Bronze' })
  assert.equal(s.balance(net, 'an'), -30)
  assert.equal(net.ledger.length, 3)
  assert.ok(s.verifyLedger(net))
  const tampered = { ...net, ledger: net.ledger.map((e, i) => (i === 0 ? { ...e, points: 30 } : e)) }
  assert.equal(s.verifyLedger(tampered), false)
})

test('CLI builds a circle and records a receipt', () => {
  const env = { ...process.env, SOCIALOS_HOME: mkdtempSync(join(tmpdir(), 'social-os-')) }
  const bin = fileURLToPath(new URL('../bin/socialos.js', import.meta.url))
  const cli = (...args) => execFileSync(process.execPath, [bin, ...args], { env, encoding: 'utf8' })
  cli('new', 'tax', '--admin', 'admin')
  cli('join', 'tax', 'an')
  cli('join', 'tax', 'bao')
  assert.throws(() => cli('receipt', 'tax', 'an', '--as', 'bao', '--scope', 's', '--evidence', 'e', '--outcome', 'o', '--event', 'x'), (e) => /VERIFIED_ISSUER_REQUIRED/.test(e.stderr))
  cli('verify', 'tax', 'bao', '--evidence', 'Register checked', '--as', 'admin')
  cli('connect', 'tax', 'an', 'bao')
  cli('answer', 'tax', 'c1', 'accept', '--as', 'bao')
  assert.match(cli('path', 'tax', 'an', 'bao'), /an → bao/)
  assert.match(cli('receipt', 'tax', 'an', '--as', 'bao', '--scope', 'GST', '--evidence', 'Ledger', '--outcome', 'Works', '--event', 'e1'), /\+10/)
  assert.match(cli('trust', 'tax', 'an'), /an: 10 \(Bronze\)\n {2}\+10 receipt:basic by bao/)
  assert.match(cli('show', 'tax'), /chain ok/)
})
