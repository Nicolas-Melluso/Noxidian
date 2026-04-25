# Release Checklist

Use this before tagging `0.1.0`.

## Verification

- `npm run typecheck`
- `npm test`
- `npm run smoke`
- `npm run build`
- open sample vault in the desktop app
- create a note
- edit and switch tabs quickly
- create a graph link
- save and restore a graph view

## Repository

- README has current screenshots or demo GIF
- CHANGELOG includes the release date
- LICENSE, SECURITY, and CONTRIBUTING are present
- package metadata points at the final GitHub remote
- CI passes on the release branch

## Originality

- no copied text, assets, icons, or branding from other apps
- public docs describe Noxidian as independent
- any compatibility references are factual and not promotional

## Packaging

- installer is not required for the MVP tag
- document that this is a developer preview until packaging lands
