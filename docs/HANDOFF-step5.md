# Handoff: step 5, rows and columns REMOVED (23 Dec 2026)
Read with HANDOFF.md and docs/HANDOFF.md (full history and design).

- Step 5 was built (PR #39, merged), then the owner asked to remove it. Do not rebuild it unless he asks.
- Branch revert/rows-columns takes out the buttons, /admin, the switch API, the save check and the table code. Uploads still add extra item rows as before.
- The database keeps tables app_settings and app_admins (unused, switch set to off). Migration file kept because it was applied.
- Not built locally or tested.

## Work rules for any AI
- Owner is not a developer: short plain language, a plan and a yes before building.
- Branch plus pull request on jahswill604/invoice-ai, never merge. Save token credit. Update and attach the handoff after every feature.

## Next
After the pull request is merged: step 6 (logo and design controls), plan first.
