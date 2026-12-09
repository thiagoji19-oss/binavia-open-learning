# Learning Passport v0.1 — minimum exchange contract

This UTF-8 JSON contract and the [synthetic practice snapshot](example.json) support local exchange. They describe a format for a learner record. Use the [short paper worksheet](../templates/manual.md) for a basic session. This Preview provides documentation and contract tests.

## Fields

The root has `schemaVersion` (integer 1), `locale` (`en` or `pt-BR`) and the five arrays below. Within each collection, IDs are unique, stable and nonempty. Each reference resolves within the file except for external source citations. Convert manually recorded timestamps with their offsets to UTC strings ending in `Z`.

| Collection | Required fields and allowed values |
|---|---|
| `items` | `id`, `version`, `objectiveId`, `purpose` (`practice`, `retention`, `transfer`) and `source` with nonempty `id`, `version`, `locator`. Give changed items new IDs. Reserve retention and transfer items until administration. |
| `activities` | `id`, `at`, `objectiveId`, `kind` (`study` or `review`). A worked example is study activity. |
| `attempts` | `id`, `itemId`, `at`, `purpose` matching the item, `response` (nonempty text or null for explicit blank), `aid` (`none`, `hint`, `reference`), `priorExposure` (false, true or null for unknown). Retention requires `baselineAttemptId` and `delayMinutes`. Transfer requires `baselineAttemptId`; include `delayMinutes` if measured. |
| `feedback` | `id`, `attemptId`, `at`, `revision` (integer starting at 1 for each attempt), `outcome`, `action`. A scoreable outcome requires `basis` with nonempty `id`, `version`, `locator`. Revisions after 1 require `supersedesFeedbackId`. |
| `reviews` | `id`, `triggerFeedbackId`, `targetItemId`, `scheduledAt`. Optional `completedAttemptId` links the matching new attempt. |

## Outcome and record rules

- Use the [protocol's outcome criteria](../PROTOCOL.md). Only `correct`, `partial`, `wrong` and `blank` enter the valid count. A scored blank requires `response: null); other scoreable results require a response. `invalid` records a known failure of the task or administration. `indeterminate` records unresolved evidence. Either may have a null response and can omit `basis`. A task with no attempt is omitted, never blank.
- Each feedback revision follows the recorded attempt in time. Append corrections in revision order. Link each to the immediately preceding feedback on the same attempt. Use the latest revision for reporting and preserve previous feedback and the first response. Save a new response, including a retest, under a different attempt ID before appending its feedback. Preserve the earlier response, aid and exposure. Record a revealing answer given by an assistant before a response as `aid: "reference"` and `priorExposure: true`.
- Retention and transfer reference an earlier practice attempt on a different item with the same objective. `delayMinutes`, if required or supplied, is the floor of elapsed minutes; a retention delay must be positive. A reviewer judges whether a transfer context or representation is meaningfully different.
- Independent performance requires `aid: "none"` and `priorExposure: false`. An assisted practice result can be scored as practice and stays out of the independent count. A scoreable independent retention or transfer record requires no aid and confirmed absence of prior exposure. Record known exposure or assistance as invalid for that observation. Use indeterminate when coverage or exposure is unknown and no independent invalidating condition is already known. Preserve historical revisions if later evidence invalidates an earlier judgment.
- Schedule review on a different item with the same objective after feedback identifies an error. A completion links a matching attempt at or after the planned time. Reopening after another error uses a new review ID and trigger.
- Keep only data the learner needs. Exclude names, credentials, account identifiers and unrelated history. Preserve original files and set unresolved conflicts aside. Use only a study record you are authorized to retain or share.
