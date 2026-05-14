# Contributing

Thanks for considering a contribution to Player Only Mode.

## Issues

Use GitHub issues for bug reports, selector updates, documentation fixes, and small feature suggestions.

Good bug reports include:

- Browser name and version.
- The extension version or commit.
- A short description of what happened.
- Steps to reproduce the issue.
- A screenshot with sensitive information removed, if useful.

Do not include cookies, account details, private URLs, or sensitive browser data in public issues.

## Pull Requests

Keep pull requests focused and easy to review.

Before opening a pull request:

1. Confirm `manifest.json` is valid JSON.
2. Run syntax checks for JavaScript files.
3. Test Enable and Disable on a matching page.
4. Update `README.md` or `CHANGELOG.md` when behavior changes.

Suggested validation commands:

```sh
jq . manifest.json >/dev/null
node --check popup.js
node --check content.js
```

## Code Style

- Keep the extension simple and focused on this one website.
- Prefer readable DOM logic over broad, fragile assumptions.
- Keep cleanup reversible so Disable can restore the page without a refresh.
- Do not add analytics, tracking, or remote code loading.
- Do not add claims or features related to providing streaming content, bypassing restrictions, or improving stream access.
