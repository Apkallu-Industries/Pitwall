## What movement does this PR introduce or refine?
A clear and concise description of the feature, fix, or enhancement. Please link to the original issue this PR is addressing.

Closes #[issue_number]

## Which sections of the orchestra are involved?
Please check all that apply. This helps reviewers understand the scope of the performance.
- [ ] Conductor (`server.js`)
- [ ] Brass (`routes.js`)
- [ ] Bass (`db.js`)
- [ ] Woodwinds (`car-map.js`)
- [ ] Rhythm Section (`hooks/`)
- [ ] Melody (`components/` or `pages/`)
- [ ] Score (`types.ts`)
- [ ] Program Notes (`README.md`, `CHANGELOG.md`)

## Performance Notes (Changes)
A brief, bulleted list of the key changes in this PR.
- Added the `useNewInstrument` hook to handle...
- Refactored the `MelodyComponent` to be more declarative.
- Tuned the database query for better performance.

## Does this require a new entry in the musical chronicle (CHANGELOG.md)?
- [ ] Yes, I have added a new `🎼 Movement` entry to the `CHANGELOG.md`.
- [ ] No, this is a minor tuning (bug fix, refactor, docs) that doesn't need a changelog entry.

## Rehearsal (Testing)
How have you tested this new composition to ensure it plays in harmony?
- [ ] Tested locally with live iRacing connection.
- [ ] Added unit tests.
- [ ] N/A