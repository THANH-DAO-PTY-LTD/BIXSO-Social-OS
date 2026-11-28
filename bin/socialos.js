#!/usr/bin/env node
import * as s from '../src/network.js'
import { fileStore, run } from './cli-kit.js'

const HELP = `Social OS: connections and a trust ledger that moves only on independent receipts

Usage
  socialos new <net> --admin ID
  socialos join <net> <member> [--name NAME]
  socialos verify <net> <member> --evidence TEXT --as ADMIN
  socialos connect <net> <from> <to>
  socialos answer <net> <connection-id> accept|decline --as MEMBER
  socialos path <net> <from> <to>
  socialos receipt <net> <subject> --as ISSUER --scope T --evidence T --outcome T --event ID [--level ${Object.keys(s.RECEIPT_POINTS).join('|')}]
  socialos revoke <net> <receipt-id> --reason TEXT --as ISSUER|ADMIN
  socialos penalty <net> <member> ${Object.keys(s.PENALTIES).join('|')} --note TEXT --as ADMIN
  socialos trust <net> <member>
  socialos show <net>

Networks are saved in .social-os/<net>.json (or SOCIALOS_HOME). Use fictional members.`

const store = fileStore('SOCIALOS_HOME', '.social-os')

run((a) => {
  const [cmd, id, x, y] = a._
  if (!cmd || cmd === 'help') return HELP
  if (cmd === 'new') {
    if (store.exists(id)) throw new Error(`Network ${id} already exists`)
    const admin = typeof a.admin === 'string' ? a.admin : undefined
    let net = s.createNetwork({ admins: admin ? [admin] : [] })
    net = s.addMember(net, { id: admin })
    store.save(id, net)
    return `Created network ${id} with admin ${admin}`
  }
  let net = store.load(id, `Run socialos new ${id} --admin ID`)
  const save = (msg) => { store.save(id, net); return msg }
  switch (cmd) {
    case 'join': net = s.addMember(net, { id: x, name: a.name }); return save(`${x} joined`)
    case 'verify': net = s.verifyExpert(net, x, { as: a.as, evidence: a.evidence }); return save(`${x} is a verified expert`)
    case 'connect': net = s.requestConnection(net, x, y); return save(`Requested ${net.connections.at(-1).id}: ${x} → ${y}`)
    case 'answer': net = s.respondConnection(net, x, y, { as: a.as }); return save(`${x} ${y}ed`)
    case 'path': { const p = s.introductionPath(net, x, y); return p ? p.join(' → ') : `No path from ${x} to ${y}` }
    case 'receipt': {
      const r = s.issueReceipt(net, { subject: x, issuer: a.as, scope: a.scope, evidence: a.evidence, outcome: a.outcome, level: a.level || 'basic', sourceEventId: a.event })
      net = r.net
      return save(`Receipt ${r.receipt.id}: +${r.applied}${r.capped ? ' (daily cap reached)' : ''}`)
    }
    case 'revoke': net = s.revokeReceipt(net, x, { as: a.as, reason: a.reason }); return save('Receipt revoked')
    case 'penalty': net = s.penalise(net, x, y, { as: a.as, note: a.note }); return save(`Penalty ${y} applied to ${x}`)
    case 'trust': { const t = s.trust(net, x); return [`${x}: ${t.score} (${t.tier})`, ...s.explain(net, x).map((l) => `  ${l}`)].join('\n') }
    case 'show':
      return [
        `Members: ${Object.values(net.members).map((m) => `${m.id}${m.verifiedExpert ? '*' : ''}`).join(', ')}`,
        ...net.connections.map((c) => `${c.id} ${c.from} → ${c.to}: ${c.status}`),
        `Ledger: ${net.ledger.length} entries, chain ${s.verifyLedger(net) ? 'ok' : 'BROKEN'}`,
      ].join('\n')
  }
  throw new Error(`Unknown command ${cmd}. Run socialos help`)
})
