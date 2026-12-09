# Release gates

Publishing requires separate human approval for the exact final package.

## A. Protocol Preview and portable skill

| Gate | Evidence required | Status of v0.1.0 |
|---|---|---|
| A1 · Authorship and provenance | Confirm contributors, ownership, attribution and permission to publish the adaptation. | The original was consulted and the maintainer authorized the adaptation and MIT distribution for components they control. |
| A2 · License and notices | Apply MIT only after express permission. Include the exact license and copyright notice. Keep third-party works, marks and commercial materials outside the grant. | Authorization recorded and MIT license included within the approved scope. |
| A3 · Documentation and portability | Verify a manual session, two-model portability if claimed, Passport states and learner packet separation. **Any early exposure of reserved items or assessment keys blocks release.** | Offline replay and archive checks apply to v0.1.0. Model results apply to the tested scenarios and configurations. |
| A4 · Scientific and independent review | Verify evidence versus design choices. Recheck the corrected Goldfish findings and record the reviewer decision. | The maintainer reported a prior independent review of v0.1. The record identifies the locally reviewed RC2 Closure tree. Independent confirmation for that exact tree remains pending. |
| A5 · Authorization and reporting | Authorize the exact final hash and destination. Include a verified private reporting route for the published repository. | Release approval pending. GitHub route prepared; activation and verification pending. |

Software features and benchmarks belong to gate B. The manual path, docs, data contract and skill define the A scope.


## B. Software reference implementation

The eight audit gates below apply to the software and Domain Packs in a later release. None closes from completing the Protocol Preview.

| Gate | Minimum evidence for the published scope |
|---|---|
| G1 · Canonical source | Approved ADR, pinned build inputs and hashes, reproducible build and disposition of legacy versions. |
| G2 · Offline and multilingual use | Clean offline run with no AI in pt-BR/en and parity of IDs, backup and conditions. Cover target browsers, keyboard, narrow screen and printing where included. |
| G3 · Data integrity and migration | Verified export/restore and declared migration paths, including retry, conflicts, rollback, failure, capacity and concurrency. Validate untrusted imports without partial writes. |
| G4 · Learning loop | Prove attempt persistence before feedback, error linked to source-based correction, review reopened after new error, alternate retest and preservation of original attempts. |
| G5 · Content and validation | Reviewed objectives, keys or rubrics, translations and source trail. For a released exam pack, verify authority, scope, revision and final keys where applicable. |
| G6 · Rights | Confirm scope and notices per component, clear exact license terms and exclude personal backups and uncleared content. |
| G7 · Evidence and review | Freeze test scope and results, obtain separated Elephant–Goldfish reviews, reconcile conflicts and close material blockers. |
| G8 · Human authorization | Approve the exact artifact hash, destination, license and visible operating scope before publication. |
