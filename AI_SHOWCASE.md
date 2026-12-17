# One flex pick cannot play two lanes

**Best AI-Powered Workflow Story · Fifth Window**

A champion can be comfortable in two positions. That does not mean a coach can spend that champion twice. I built a pre-match draft simulator around a question that a count per lane cannot settle. If the opponent takes just one more name off the board, can we still field five?

## The failing intuition

Suppose there are two candidates for top and mid. Each can play either position. A third candidate covers support. The lane counters look healthy at two, two and one. Remove one of the two flexible champions and the other one has to be in two places. The correct answer is infeasible. Counting available champions independently misses this entirely.

I gave JetBrains Junie CLI a small contract in a new repository. It could see a role list, anonymous example champions and test expectations. It did not need game records, an account profile or telemetry. Junie chose an augmenting path algorithm. When a flexible candidate has an owner, the solver first tries to move that role to another candidate. It then repeats the matching with each candidate excluded to identify every critical loss.

## Replay the work

The [recorded terminal](evidence/junie.cast) is an asciicast v2 stream with timestamps. It includes selected CLI events, the observed file changes, an independent test rerun and quota fields only. Use an asciicast player locally or read the JSON lines. The demo compresses idle time. No game data was involved in the Junie run.

JetBrains Junie CLI 26.12.2 (4327.4) ran on December 17, 2026. The credential was supplied privately to the child process. Here is the command in the project directory, with the executable resolved through PATH. The wrapper used the same arguments and captured the event stream without saving raw output.

~~~sh
air limit --json
junie --skip-update-check --share-anonymous-statistics=false --model=gpt-6.1-terra --effort=low --max-steps=6 --config-default-locations=false --mcp-default-locations=false --skill-default-locations=false --output-format=json-stream --task 'Implement one offline League draft module and tests ONLY. Create src/pinch.mjs exporting function pinch(roles,pool), where roles is an array of distinct open role strings, pool an array of {name, roles:string[]} unique champions. Return {feasible:boolean, critical:string[], assignment:object} mapping each open role to a distinct eligible name, or {} when impossible. critical lists in lexical order every single champion whose removal makes a currently feasible assignment impossible, otherwise []. Use exact augmenting-path matching, no mutation. Create test/pinch.test.mjs with node:test + strict assert covering flex swaps, shared bottleneck, impossible, empty, surplus, immutability. Use one heredoc command for both files, then run node --test test/pinch.test.mjs. No dependencies, no other files, no environment inspection. Keep response short.'
node --test test/pinch.test.mjs
air limit --json
~~~

Air CLI measured the plan quota. Junie authored [the solver](src/pinch.mjs) and [six tests](test/pinch.test.mjs) and ran the tests. There were no tests before the handoff. The independent rerun passed all six, including an impossible lineup, flex reassignment, a shared bottleneck, empty roles, surplus candidates and immutable inputs. Both files remain byte-for-byte as returned. The [sanitized event receipt](evidence/junie-run.json) contains their original SHA-256 digests. Recheck them with the following command.

~~~sh
shasum -a 256 src/pinch.mjs test/pinch.test.mjs
~~~

## What I checked after the agent stopped

I wrote a second solver in the test suite that tries every possible assignment recursively. It has no augmenting paths. I enumerated all 4,096 ways to connect three roles and four candidates and checked feasibility, the exact set of fatal deletions and the validity of every returned witness. They agreed. That is an exhaustive small-graph check, not a proof for arbitrary inputs.

I then added a second layer outside Junie's module. Already committed champions may still be flexible. The application enumerates each valid arrangement of those picks, asks Junie’s solver about the unfilled roles, and reports only threats shared by **all** viable arrangements. In the Game 3 drill, a six-deep shortlist loses mid if LYON bans Orianna. After Rell and Orianna are banned, the smallest depth with one-ban resilience is eleven. Click **Widen to 11** and inspect the new matching. That is the path from a coding tool to a coaching decision.

The protocol, data aggregation, browser experience, TypeScript search, HTTP service, independent verification and packaging were developed with Codex. Junie has a distinct, inspectable contribution. Air measured usage only. The product itself has no runtime model calls. The final suite has 65 tests, including Junie's six.

## Cost evidence

| Observation (UTC) | Used | Available | Top-up used |
| --- | ---: | ---: | ---: |
| Before, 15:37:49 | 0.22 | 34.78 | 0.00 |
| Immediate, 15:38:47 | 0.24 | 34.76 | 0.00 |
| Later check, 16:00 | 0.25 | 34.75 | 0.00 |

The [later quota reading](evidence/air-later.json) confirms the plan limit stayed at 35.00. Air reports a shared rounded meter, initially up 0.02 and later up 0.03. It cannot isolate one task. The task result separately reported 0.02621495 for gpt-6.1-terra and 0.00073790 for gpt-6-luna, or **0.02695285** combined. No top-up or cash purchase was made. We used the tool's cost fields for attribution.
