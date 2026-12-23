# Administrator tools: build plan

Status: **draft, awaiting approval.** No admin UI code is written until this plan is approved.

The screens and states are already fixed in `plan.md` (Administrator rows, Stage 6). The templates are T5 (staff shell), T7 (staff list) and the drawer `Dialog variant="side"` built for the attendant. Application review uses reference image 1 (P1) as its closest analogue. This file only adds the build order and the questions that are new now.

## Screens (from plan.md)
| Screen | Route | Primary action |
|---|---|---|
| Application list | `/admin/applications?status=` | Open the oldest waiting |
| Application review | `/admin/applications/[id]` | **Approve** (with validity). Secondary: Request information, Reject |
| Approved students and codes | `/admin/priority-students` | Revoke code (per row, confirmed with a reason) |
| Revoke code | drawer from the list or the review | Revoke code (danger) |
| Admin home | `/admin` | Replaces today's placeholder with counts that link to the lists. Admins can also open the queues and speaker pages read-only |

## Stages
**D1. Service layer and mock.**
- `AdminApplicationService`:
  - `watchList({status, q, offset})`, returning rows with no description text;
  - `watch(id)`;
  - `evidenceUrl(fileId)`;
  - `approve(id, {validUntil, version})`;
  - `requestInfo(id, {message, version})`;
  - `reject(id, {reason, nextStep, version})`.
- `AdminCodeService`: `watchList({status, q, offset})` and `revoke(code, {reason})`.
- **Optimistic concurrency:** every decision sends the `version` the screen saw. A stale one fails with a new `already_decided` error that names who decided and when.
- Mock:
  - seed about 30 applications across every status, plus codes that are active, expiring within 14 days, expired and revoked;
  - deciding updates the student's side live, through the existing store and BroadcastChannel;
  - dev panel: an "Admin" persona and an "another admin decides this now" trigger.
- Contract, plus unit tests: approve/reject/request-info transitions, version conflicts, revoke, and expiry.

**D2. Application list (T7).**
- Tabs: To review, More info, Approved, Rejected, Revoked, All, each with a count.
- Search by name or matric number, with debounce, kept in the URL with the status.
- 50 rows per page. Each row shows name, matric, category, submitted time (with "waiting 3 days"), file count and a StatusLabel.
- "Open the oldest waiting" as the primary action. Empty state for each tab.

**D3. Application review (P1).**
- Layout:
  - left: an evidence viewer (images with zoom, PDFs paged through the browser's own viewer, a file switcher);
  - right: a paper card with the student, category, description and impact, the timeline, and the decision bar.
- Decision drawers:
  - Approve: validity, defaulting to the end of the semester, or "No end date".
  - Request information: a student-facing message (required), with a preview.
  - Reject: a reason and a next step, both required, with a preview.
- Every outcome state, "evidence failed to load", and the conflict banner when another admin decided first.

**D4. Approved students and codes, and revoke.**
- List with filters: Active, Expiring soon (≤ 14 days), Expired, Revoked; plus search.
- Revoke drawer: a required reason, a preview of exactly what the student will see, and a done toast. Revoking also cancels a waiting priority ticket (see Q4).

**D5. Admin home and polish.**
- Counts on the home page. The four viewports (laptop first). A keyboard pass, offline and two-admin walkthroughs, and docs.

Each stage ends as before: checks, browser pass, `ui-progress.md`, a short report, then stop.

## Questions (my recommendation first)
1. **Evidence previews in the mock.** The mock stores only file names and sizes, not the files themselves.
   *Recommended:* keep uploaded files in IndexedDB in the mock, so the admin sees the real image or PDF the student chose. Seeded applications get small generated sample documents labelled "Sample". The alternative, a placeholder card with no preview, wouldn't test the viewer at all.
2. **End of semester for the default validity.** The mock uses May 30.
   *Recommended:* keep one setting (`RULES.semesterEndsOn`), shown in the Approve drawer with a date field to change it. The real dates come from the backend later.
3. **Two admins deciding at once.**
   *Recommended:* the first decision wins. The second admin's drawer stays open with their text kept, plus a banner: "Grace Udo approved this at 10:42." They can only close it.
4. **Revoking a code while the student is waiting in the priority queue.**
   *Recommended:* the ticket stays in line but moves to the general queue at its original join time, and the student is told why. The alternative, cancelling the ticket outright, punishes them twice.
5. **Who can see medical details.** Admins only, as agreed. *Recommended:* also keep descriptions out of list rows and out of the browser's saved state where possible (no localStorage drafts of decision text), and show "Only administrators can see this" above the evidence.
6. **Admin access to the attendant pages.** *Recommended:* admins can open Queues and Speaker read-only, but not the serving console. Serving stays with attendants, so nobody holds a counter by accident.
