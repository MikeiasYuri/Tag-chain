# Security policy

## Scope

Tag Chain is a static site without a server or accounts. Runs, settings and progress stay in the player's browser. The main untrusted inputs are challenge links and stored recordings.

Reports of particular interest:

- a challenge link or stored recording that runs code, injects markup or hangs the page
- a flaw in the offline cache that serves content from the wrong origin or build
- a compromised dependency or a weakness in the GitHub Actions workflows

A challenge link carries a checksum against damage, not a signature. An invented but plausible target is a known limit, not a vulnerability.

## Supported version

Only the current `main` branch, which is the version on the public site, receives fixes.

## Reporting

Do not publish details of a vulnerability in an issue, discussion or pull request.

1. If the repository's **Security** tab offers **Report a vulnerability**, use it.
2. Otherwise, open a GitHub issue that says only that you have a security report and asks for a private channel. Leave out the details.

Once a private channel is open, include the affected URL or commit, the browser, steps to reproduce, and the impact.
