# Project Workflow

When asked to implement or fix something, carry the task through implementation and verification before reporting completion.

## Completion Loop

1. Identify the requested outcome and inspect the relevant code, tests, and project commands.
2. Make the smallest focused change that achieves the outcome. Preserve existing user changes and avoid unrelated refactors.
3. After editing, run the most focused relevant check available, then run broader relevant checks when practical.
4. If a check fails because of the change, diagnose it, fix the issue, and rerun that check. Continue this repair-and-retest loop until the relevant checks pass or a genuine blocker prevents progress.
5. Review the final diff for unintended changes and confirm the requested behavior is covered.
6. Report what changed, which checks ran and their results, and any remaining blocker or unverified behavior.

## Stop Conditions

- Do not stop merely because files have been edited. Stop when the requested outcome is implemented and verified, or when a concrete blocker requires user input or unavailable access.
- Do not claim success when checks fail or were not run; state that clearly and explain why.
- Do not expand the task into unrelated improvements. Do not repeat checks that already passed unless a later change could affect them.
- Ask before destructive or externally consequential actions, and never expose secrets in output.
- If a long-running command is still needed to verify the task, wait for its result before giving the final report.