# Security policy

## Reporting a vulnerability

Please **do not open a public issue** for a security problem.

Report it privately through GitHub: **[Report a vulnerability](https://github.com/iltempe/openband/security/advisories/new)**
(the repository's *Security* tab → *Report a vulnerability*). Only the maintainers see the report; we
discuss the fix with you there and publish an advisory, with credit if you wish, once a fixed release is out.

Useful to include: the version (`Diagnostics` in the main menu ☰ shows it), where it runs (online studio,
desktop app, `npx` MCP server, `.mcpb`), the steps to reproduce, and what an attacker gains.

## Supported versions

Only the latest release gets security fixes: every release is a full release for every platform, so
updating is the fix.

## Scope

- The online studio and the desktop app (Electron).
- The local MCP server and bridge (`server/`): the HTTP/WebSocket endpoints, pairing, the project store.
- The release artifacts built by `.github/workflows/release.yml`.

Third-party web plugins (WAM) and native plugins loaded by the user run with the trust the user gives them;
problems in those belong to their authors, but tell us if OpenBand exposes more than it should.

---

# Politica di sicurezza (IT)

Non aprire un issue pubblico per un problema di sicurezza: segnalalo in privato da
**[Report a vulnerability](https://github.com/iltempe/openband/security/advisories/new)** (scheda
*Security* del repository). Solo i maintainer vedono la segnalazione. Le correzioni arrivano nell'ultima
release, per tutte le piattaforme.
