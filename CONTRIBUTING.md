# Contributing

Thanks for helping shape Noxidian. The project is early, so small, focused pull requests are easiest to review.

## Setup

Use a Node version manager such as `fnm`.

```powershell
fnm install 24.15.0
fnm use 24.15.0
npm install
```

## Local Checks

Run these before opening a pull request:

```powershell
npm run typecheck
npm test
npm run smoke
npm run build
```

## Code Guidelines

- Keep vault data local-first and human-readable.
- Prefer small services with explicit responsibilities.
- Validate data crossing IPC or filesystem boundaries.
- Keep graph/editor logic testable as pure functions where possible.
- Avoid adding mandatory cloud services or telemetry.

## Pull Requests

Include:

- what changed
- why it changed
- test results
- screenshots or short clips for visible UI changes

## Independence

Do not copy assets, branding, text, or implementation details from other note apps. Noxidian can learn from familiar workflows while keeping its code, visual identity, and documentation original.
