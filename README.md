# BIXSO Social OS

![BIXSO Social OS: real demo output of BIXSO Social OS with fictional data](docs/media/bixso-social-os.png)

Connections, warm introductions and a trust ledger for a professional community, where trust goes up only when someone independent can show why. It is for member networks, associations and expert circles that want reputation you can inspect.

- **Connections need an answer.** A request stays pending until the person asked accepts or declines it. Nobody connects to themselves, and duplicates are refused.
- **Introduction paths.** The shortest chain of accepted connections between two members, for asking a mutual contact to introduce you.
- **Receipts, not likes.** Trust moves up only on a receipt that names the scope, the evidence, the outcome and the event it is about. The issuer must be a verified expert or an admin, and must not be the member being vouched for. The same event never counts twice.
- **A daily cap** limits how much trust a member can gain in one day, by tier.
- **An append-only ledger.** Revoking a receipt or applying a penalty adds a new entry with a reason; nothing is edited or deleted. Each entry is chained by SHA-256, so an edited ledger no longer verifies, and every point can be explained.

The software is provided under the MIT license. Nothing in that license or in this repository excludes, restricts or modifies any right or remedy you have under the Australian Consumer Law, or any other law, that cannot lawfully be excluded.

## Who it's for

- **Builders:** developers of community, membership or marketplace platforms can use the receipt-based trust ledger and introduction paths.
- **Community managers:** tell us what should earn trust in your community.

<!-- bixso-os-origin:start -->
## Where this comes from

These rules come from **[Bixsonet](https://bixso.net)**, a professional network that BIXSO builds and runs. This repository is the open concept and a lite reference implementation of its rules: plain functions, local files and no accounts. The product adds what a real service needs, such as accounts, hosting and support, and it is still being built.

Ideas and changes made here are reviewed for Bixsonet as well. See this project's [roadmap](docs/ROADMAP.md) and [how BIXSO OS is run](https://github.com/THANH-DAO-PTY-LTD/.github/blob/main/GOVERNANCE.md).
<!-- bixso-os-origin:end -->

## Try it

Use Node.js 22 or later. There are no dependencies to install.

```sh
npm test
npm run demo
```

The demo builds a fictional circle of small-business owners and an accountant, including the steps the ledger refuses.

Run your own network from the command line. Networks are saved in `.social-os/<id>.json` in the current folder.

```sh
node bin/socialos.js new tax --admin admin
node bin/socialos.js join tax an
node bin/socialos.js join tax bao
node bin/socialos.js verify tax bao --evidence "Register checked" --as admin
node bin/socialos.js receipt tax an --as bao --scope GST --evidence "Ledger export" --outcome "Lodged" --event q1
node bin/socialos.js trust tax an
node bin/socialos.js help
```

## Limits of this preview

- One computer, one file per network, with no accounts, messaging or feed. `--as` is typed, not authenticated.
- Expert verification records what an admin checked; this software does not check registers or identities itself.
- Use fictional members. Do not put real names, contact details or professional records in this preview or in issues.

## Use it as a library

```js
import { createNetwork, addMember, issueReceipt, trust } from './src/network.js'
```

Every function returns a new network and leaves the previous one unchanged.

## Help shape it

Open an [issue](https://github.com/THANH-DAO-PTY-LTD/BIXSO-Social-OS/issues) if a rule does not match how your community earns trust. See [CONTRIBUTING](CONTRIBUTING.md) and the [security policy](SECURITY.md).

<!-- bixso-os-family:start -->
## BIXSO OS family

Small, local-first, MIT-licensed tools for running real work, each built from the rules of a BIXSO product.

| Project | What it does |
| --- | --- |
| [BIXSO Service OS](https://github.com/THANH-DAO-PTY-LTD/BIXSO-Service-OS) | Run a one-person service business: Company, Flow and Work in a local web app. |
| [BIXSO Sourcing OS](https://github.com/THANH-DAO-PTY-LTD/BIXSO-Sourcing-OS) | B2B sourcing workflows from RFQ to delivered order, with a receipt for every step. |
| [BIXSO Consulting OS](https://github.com/THANH-DAO-PTY-LTD/BIXSO-Consulting-OS) | An evidence-first record of a consulting engagement. |
| [BIXSO Construction OS](https://github.com/THANH-DAO-PTY-LTD/BIXSO-Construction-OS) | An outdoor or landscape job from site survey to handover. |
| [BIXSO Paperwork OS](https://github.com/THANH-DAO-PTY-LTD/BIXSO-Paperwork-OS) | One shared record of a paperwork matter between a client and their professionals. |
| [BIXSO Travel OS](https://github.com/THANH-DAO-PTY-LTD/BIXSO-Travel-OS) | Trip plans where every suggestion explains itself, plus traveller-host meetups. |
| [BIXSO Sport OS](https://github.com/THANH-DAO-PTY-LTD/BIXSO-Sport-OS) | Community pickup games with a fair waitlist, check-in and results. |
| [BIXSO Social OS](https://github.com/THANH-DAO-PTY-LTD/BIXSO-Social-OS) (this project) | Connections and a trust ledger that moves only on independent receipts. |
| [BIXSO Academy OS](https://github.com/THANH-DAO-PTY-LTD/BIXSO-Academy-OS) | Learning evidence where AI gives feedback and people verify. |

Release news, questions and ideas: [r/BIXSO](https://www.reddit.com/r/BIXSO/).

## Work with BIXSO

Want this set up for your business, or shaped around how your team actually works? BIXSO provides business workflow advisory and implementation. See [bixso.ai](https://bixso.ai/?utm_source=github&utm_medium=readme&utm_campaign=bixso-os&utm_content=social-os).
<!-- bixso-os-family:end -->

## License

[MIT](LICENSE) · Copyright (c) 2026 Thanh Dao Pty Ltd. See [docs/PROVENANCE.md](docs/PROVENANCE.md).

BIXSO and the BIXSO logo are trademarks of Thanh Dao Pty Ltd. The MIT license covers the code, not the names or logo; see [TRADEMARKS.md](TRADEMARKS.md).
