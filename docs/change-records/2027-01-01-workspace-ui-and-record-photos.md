# Workspace UI and record photo delivery record

## Review scope

This document records changes that were already pushed to `development` on January 1, 2027, before a feature-branch pull request was opened. The accompanying PR changes documentation only. It provides retrospective documentation review; it does not represent prior approval of the shipped code or recreate its original code diff.

## Shipped commits

| Commit | Change |
| --- | --- |
| [f83fd8c](https://github.com/duskysabs/ROAMIGO-frontend/commit/f83fd8c) | Shared workspace skeletons and side drawers |
| [5fe8400](https://github.com/duskysabs/ROAMIGO-frontend/commit/5fe8400) | Customer vehicle category selection |
| [139ffab](https://github.com/duskysabs/ROAMIGO-frontend/commit/139ffab) | Admin overview and policy settings |
| [3292fa2](https://github.com/duskysabs/ROAMIGO-frontend/commit/3292fa2) | Staff and fleet directories with private record photos |
| [9bedc47](https://github.com/duskysabs/ROAMIGO-frontend/commit/9bedc47) | Workspace documentation and validation results |
| [2100471](https://github.com/duskysabs/ROAMIGO-frontend/commit/2100471) | Integration with upstream development changes and conflict resolutions |

## User-visible changes

- Admin overview presents real operational counts, attention items and grouped management links.
- Payment and booking notice settings use clearer forms, current-policy summaries, previews and consistent capitalization. Conditional fields and policy confirmation rules remain enforced.
- Staff, Vehicles and Drivers use consistent filters, tables, status badges, quiet details actions and mobile record cards.
- Record details and multi-field editors use side drawers. Shared Dialog behavior retains focus handling, nested Escape isolation and busy-state dismissal protection.
- Admin and Staff loading states reuse the customer Skeleton primitive through WorkspaceSkeleton.
- Staff and Driver portraits share one stored photo. Vehicles have separate photos, and paired records show compact thumbnails. Missing images use initials or a vehicle placeholder.
- Existing record edit forms offer upload, replacement and confirmed removal. Photo changes save immediately and independently of profile form fields.
- Customer vehicle selection uses category-specific illustrations and explains passenger-capacity constraints.

## Photo storage and configuration

Photos are stored in the private Supabase `record-photos` bucket and served through authenticated Admin routes. Objects use `staff/<staff UUID>.webp` and `vehicles/<vehicle UUID>.webp` paths; Driver requests resolve their linked Staff ID.

The frontend requires server-only `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`. Deployment values must be configured in the hosting environment and must not be committed. No service-role key is required.

Uploads accept still JPEG, PNG or WebP files up to 5 MB and 16 million decoded pixels. Sharp normalizes orientation, strips source metadata, resizes images and stores WebP. Authenticated downloads use unique cache keys so replacement and removal do not display stale objects. Runtime photos are not written to the frontend filesystem.

The backend setup is recorded in [supabase/record-photo-storage.sql](https://github.com/duskysabs/ROAMIGO-backend/blob/dev/supabase/record-photo-storage.sql).

## Recorded verification

The following checks passed on the merged implementation represented by `2100471`, before this documentation PR:

- `node --test tests/*.test.mjs`: 235 tests passed.
- `npm run lint`: passed.
- `node node_modules/typescript/bin/tsc --noEmit --incremental false`: passed.
- `npm run build`: passed.

Before the upstream merge, desktop/mobile directory and photo-control layouts were reviewed. Live Supabase upload, download, replacement and removal also passed using generated solid-color image data on an existing synthetic Staff record; its original empty-photo state was restored. Those live photo checks were not rerun after the upstream merge. Browser reinspection of the merged UI was unavailable.

These are recorded local results, not a claim about CI status. No tests or builds were rerun for this documentation-only PR.

## Review checklist

- Verify the commit references and stated feature scope.
- Confirm that verification evidence and its limits are described accurately.
- Confirm deployment photo settings are configured without committing credentials.
- Record any outstanding implementation concerns in a follow-up feature PR.

Future changes must start on a feature branch and be reviewed through a PR into the appropriate integration branch. Direct pushes to shared branches are outside the normal workflow.
