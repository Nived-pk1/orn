# Step 9.3e: family reactions of a compound in the direct list and the inspector (plan only, 2026-12-07)

Reviewer answer 3 (9.3d): yes, with the same two answers and the same Study fold; not in the 9.3 deploy. No code here.

## Problem
Both places judge only reactions that NAME the compound. On the 30 Nov export 39 of 275 general reactions name a species as a reactant and 4
as a main product, so almost nothing written for a family is listed or judged there.

## What is shown
| Place | New block | Which general reactions |
|---|---|---|
| Direct list (making X) | "General reactions that may make X" | a main product is a family X belongs to; 9.2's broader-family rule still leaves out and counts |
| Species inspector (X) | "General reactions of its families" | a reactant is a family X belongs to |

Each row carries the two answers in route search's words. In the direct list the product answer needs a compound going in: a chosen start in
the reactant family; without one the row says "Not checked for a particular compound". EXCLUDED, OTHER and carbon-refused rows are not mixed
into this list: see the next section.

## Refused rows are shown, in their own closed section (reviewer, 2026-12-07 night)
In the direct list and the inspector, EXCLUDED, OTHER and carbon-refused rows are NOT hidden. They go in their own closed section,
"Doesn't work for <compound> (n)". Each row gives the reason and what happens instead (a link when `insteadReactionId` is set), and never
looks usable (no route or use wording, no action as for a working reaction). For JEE, why a reaction fails matters as much as the ones that
work. Route search stays as it is: removed and counted.

## Study fold
Rows whose product is not stated go under one closed line, closed also when it holds every row, with the explaining words of 9.3d said about
reactions instead of routes. Studio lists all rows open.

## Files
| File | Change |
|---|---|
| `src/core/graph/route/family-uses.ts` (new) | the two lists for a species: bounded (cap and counted remainder), sorted by name then ID, judged with `judgeRoute` |
| `src/core/graph/route/words.ts` | the fold line takes the noun (route / reaction) |
| `src/features/precursor-explorer/direct-block.tsx` | the new block and its fold |
| `src/features/inspector/view-substance.tsx`, `model/study-connected.ts` | the new block, in both inspectors |

## Order and tests (each seen RED)
1. Measure on the 30 Nov export: rows per compound (median, largest) and time per compound. Set the cap from that.
2. Core: membership through the class tree; each verdict (refused rows returned apart, with reason and `insteadReactionId`); the broader-family rule; the cap and its counted remainder; determinism.
3. Views: block shown, the closed "Doesn't work for" section with its count, reason and link, fold closed and explaining itself (Study), open (Studio). Screenshots desktop and Pixel 7, opened.

## Size
Study has about 820 bytes of the Phase 9 allowance left. Both places are in lazy chunks; the initial download must not grow. Measure.
