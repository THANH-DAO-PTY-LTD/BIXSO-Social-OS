// A fictional small-business circle: connections, a warm introduction path and receipt-based trust.
import * as s from '../src/network.js'

const say = (x) => console.log(x)
const refused = (fn) => { try { fn(); say('  (unexpectedly allowed)') } catch (e) { say(`  refused: ${e.code}`) } }

let net = s.createNetwork({ admins: ['admin'] })
for (const id of ['admin', 'an', 'bao', 'chi']) net = s.addMember(net, { id })
net = s.verifyExpert(net, 'bao', { as: 'admin', evidence: 'Accountant registration checked on the public register' })

net = s.respondConnection(s.requestConnection(net, 'an', 'bao'), 'c1', 'accept', { as: 'bao' })
net = s.respondConnection(s.requestConnection(net, 'bao', 'chi'), 'c2', 'accept', { as: 'chi' })
say(`Introduction path an → chi: ${s.introductionPath(net, 'an', 'chi').join(' → ')}`)

say('An tries to vouch for their own work:')
refused(() => s.issueReceipt(net, { subject: 'an', issuer: 'an', scope: 'x', evidence: 'x', outcome: 'x', sourceEventId: 'x' }))
say('Chi, not verified, tries to issue a receipt:')
refused(() => s.issueReceipt(net, { subject: 'an', issuer: 'chi', scope: 'x', evidence: 'x', outcome: 'x', sourceEventId: 'x' }))

const r = s.issueReceipt(net, { subject: 'an', issuer: 'bao', level: 'intermediate', scope: 'Set up GST reporting', evidence: 'Reviewed the first quarter export', outcome: 'Lodged on time', sourceEventId: 'q1-review' })
net = r.net
say(`Bao issued a receipt: +${r.applied}. An is now ${JSON.stringify(s.trust(net, 'an'))}`)

net = s.revokeReceipt(net, r.receipt.id, { as: 'bao', reason: 'The export belonged to another business' })
say(`After revoking: ${JSON.stringify(s.trust(net, 'an'))}`)
for (const line of s.explain(net, 'an')) say(`  ${line}`)
say(`Ledger chain intact: ${s.verifyLedger(net)}`)
