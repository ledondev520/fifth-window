# How to read Fifth Window

## Population and ownership

The [official starter](https://github.com/cloud9esports/stl-hackathon-2026-grid-starter/tree/af2355877299e99b27e247951415e6fb5a40fc82) contains 1,741 League games. We used the League tables and League feeds only. We joined the game and active roster metadata by series, game and session, retained finished valid sessions with a known winner, required two teams of five distinct named champions and deduplicated game IDs. That left 1,694 games across 728 series, 28 patches, 2025–26. There were 1,697 valid finished rows before roster and duplicate checks. The bundled results report pooled counts. No player profile, match log, raw excerpt or reconstructible lineup database ships with the app.

A team is a stable team ID across renames. For each of seven teams we count total picks, early and late picks, and picks in the last 30 valid games. We independently read 35 distinct compressed feeds covering each team's six most recent series in the release. Bans come from the last full, valid, finished event state. Only complete ten-distinct-ban games with five bans per team contribute. A ban denominator can differ from a pick denominator. The late bucket includes games 3–5 in this sample, including shorter series. Some games and formats in this pool predate a uniform Fearless rule set. Treat the split as observational.

Team counts below two are suppressed and contribute zero to frequency features. Champion results need five games. Pairs require ten games. The app contains 1,127 allied pairs and 1,387 cross-team pairs. The planning list has 155 named champions with manually assigned role possibilities. It is an editorial pool for the dataset period, not a live patch roster. Coaches should verify unusual lanes. A role with few documented options can remain uncovered even at maximum depth.

Registered participants with current permission can rebuild the pooled statistics during the event using Python 3.11+, curl, and zstd.

~~~sh
python3 research/aggregate.py --participant
npm test
~~~

The command streams from the pinned release. Run only after reading the [data license](https://github.com/cloud9esports/stl-hackathon-2026-grid-starter/blob/main/LICENSE.md). Neither the MIT license nor this project grants access to that data. The [organizer's distribution guidance](https://github.com/cloud9esports/stl-hackathon-2026-grid-starter#license-in-plain-words) allows aggregate results. Never commit original files or derived extracts. This demonstration is for the hackathon only. Stop use of restricted data when the license expires. A later release should use independently cleared inputs.

## Turn semantics

A opens. Uppercase means ban and lowercase means pick. The twenty turns are `ABABAB abbaab BABA baab`. First pick is independent of map side. Every completed game locks the ten picks for both teams in later games, while bans reset. See the [Fearless format](https://lolesports.com/en-US/news/fst-2025-primer). Each team's committed picks must admit a distinct position assignment. The practice generator alternates illustrative winners, reserves ten available picks from team preferences, then chooses distinct bans. A generated drill is a counterfactual setup.

## A ban can look cheap and still be fatal

For each open role, keep the team's top K documented role-compatible names before removing locks. For each feasible arrangement of committed flex picks, construct a bipartite graph of roles and available champions. Seek a full matching. Remove each candidate and solve again. A name is critical only when every initially viable arrangement fails without it. A coach can still choose outside the shortlist. The recovery button searches up to depth 20 for the first pool that is feasible with no critical names.

## Scenario math

The win estimate is an uncalibrated scenario scale, always expressed for Cloud9. It is neither a betting probability nor an observed win rate for the hypothetical lineup. The following fixed coefficients are design choices. They have not been fitted for predictive accuracy.

1. Let F equal half the full team pick share plus one quarter each of recent and stage-specific share. Add 0.65 F and 0.85 times (wins − games/2)/(games + 60) per pick.
2. For each pair compute (wins − games/2)/(games + 40) in the relevant orientation. Allied pairs are symmetric and receive weight 0.8. Cross-team matchups reverse sign when sides swap and receive weight 0.65. A pair counts once.
3. For a ban use 0.6 times the opposing team's F minus our F, with the difference taken before scaling. A high-denial ban can still self-pinch. Coverage is shown separately so the coach can see the disagreement.
4. Sum Cloud9 terms, subtract opponent terms and apply 100/(1 + exp(−score)). For each legal action enumerate every legal reply. Maximize for Cloud9 and minimize for its opponent. Two consecutive picks by one side optimize together. The last pick has no reply. Ties at two decimals resolve alphabetically.
5. Report the current percentage, post-action value and reply-adjusted percentage. Net change is the two-action leaf minus the original estimate in percentage points. Recompute after every commitment. A later search may prefer a different reply once it can see another move ahead.

No adjustment for coaching quality, roster changes, patch drift or confounding by team strength. Late-game samples select for series that lasted that long. Interpret the gap as a reason to rehearse. The reserve solver provides a separate, testable feasibility guarantee under the chosen role list.
