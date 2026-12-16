# Can students explain a fresh graph a day later?

**Status** Proposed classroom pilot. No results have been collected.

## Set up

Invite a class studying linear graphs. Get appropriate school and family permissions before recruiting. Use anonymous study codes, keep the lookup offline with the teacher and leave names out of exports. Participation should be voluntary and unrelated to grades.

1. Give everyone a two-minute warm-up. Show two lines that begin together. Ask which object is faster and why. Record whether the explanation uses equal time intervals.
2. Within each warm-up group, randomly assign students in pairs to Motion Lab or a worked example. Use a coin flip for any unmatched student. Record the allocation before teaching.
3. Allow six minutes per group. Use the same teacher, rover numbers, swapped starts, crossing and tank calculation. The comparison group reads worked steps with the same diagrams. The lab group predicts, explains and replays. Keep students from sharing answers until the delayed task.
4. Collect a short written explanation from both groups. Ask what happens to speed when only the starting position changes. Record time and any help. Offer the other activity to everyone after the delayed test.

## Delayed task, 24 hours later

Give an unlabeled-by-condition sheet with two straight lines. Plot time in minutes horizontally and distance from the station in metres vertically. Draw line M from (0, 38) to (5, 48) and line N from (0, 6) to (5, 31). Both objects move away from the station. Ask who is faster and how the student knows. Give no hints.

| Point | Evidence |
| --- | --- |
| 1 | Selects N, even though M is farther from the station. |
| 1 | Compares changes of 25 m and 10 m over the same five minutes, or shows equivalent reasoning. |
| 1 | Gives both rates correctly with units, N at 5 m/min and M at 2 m/min. |

Score written work without seeing the assigned condition. Have a second reader score a sample independently. Discuss disagreements and keep both original scores.

## Decide what to change

The primary outcome is the proportion scoring 3/3 in each group. Report counts, denominators, the percentage-point difference and an uncertainty interval. Record missing delayed tests separately and show how counting them as failures affects the comparison. Use the pilot to estimate feasibility and uncertainty before planning a larger study.

Separately, compare each lab flag against a teacher's independent reading of the learner's explanation. Record confirmed use of height, clear disagreement or insufficient evidence. Review false flags before adding more topics. If students can compute rates but still choose M, revise the crossing prompt. If they choose N without giving units, revise the units exercise.

Use [the blank score sheet](pilot-scores.csv). Leave unavailable fields empty. No student information goes to Cognify's AI classroom.

## Zero-credit, zero-signup runbook (10–20 real participants)

Motion Lab (`https://cognifier.in/motion/index.html` or offline `devpost/studio/Motion-Lab.html`) requires **no account, no Gmail login, no database, and zero AI credits**.

1. Assign anonymous codes offline (`S01`–`S20`) in a private teacher note (never put names in `pilot-scores.csv`).
2. Share this direct link to the **Motion Lab group** (random half after the 2-minute warm-up):
   > *"Take 6 min on this zero-login simulation: `https://cognifier.in/motion/index.html` — pick which rover is faster, explain why, switch the head start, replay to 12 s and +1 s, then do the water tank question. Reply with your 3 choices + 2 tank rates (no login needed)."*
3. Send the **worked-example group** (other half) the same rover & tank numbers as static steps/diagrams for 6 minutes.
4. **24 hours later**, send everyone the fresh graph `M: (0, 38)→(5, 48)` vs `N: (0, 6)→(5, 31)` with no hints and score blind (`0–3`) into [pilot-scores.csv](pilot-scores.csv).
5. Report exact counts/denominators (e.g., `7/10` vs `3/10`), percentage-point difference, missing delayed responses, and any false `height_flag` disagreements. Do **not** include synthetic, self-taken, or simulated entries.
