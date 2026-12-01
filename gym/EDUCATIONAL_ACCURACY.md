# Educational accuracy and CI policy

GoForge targets Go 1.23. Educational accuracy is a release requirement, not a consequence of a green CI.

## Sources and review

- Use the Go language specification (https://go.dev/ref/spec), memory model (https://go.dev/ref/mem), standard library documentation and Go release notes as primary sources.
- Verify implementation details against the pinned Go 1.23 source tree (https://github.com/golang/go/tree/go1.23.0/src). Distinguish API guarantees from implementation details and examples of possible goroutine schedules. Label features introduced after Go 1.23 explicitly.
- Interview repositories are inspiration, not authoritative evidence of language guarantees. Exercises, explanations and diagrams may be original; factual claims must be grounded in primary sources.
- For every new or substantially revised lesson, read the relevant sources, compare the contract, reference solution and tests, and check the code examples, quiz explanations and animation states against those sources. Record specific links and remaining uncertainties in the PR or commit description. Use runnable examples/tests for subtle behavior when possible. Do not label an unreviewed claim verified.
- Before release, review the changed lessons for technical accuracy, including every animation frame and mobile readability. CI validates structure and selected executable behavior, not the truth of prose or every possible concurrent interleaving. Existing lessons are not retroactively certified by adding this policy.

## CI

Fast CI is permitted only on feature-branch pushes whose current push AND cumulative changes since a successful Full CI baseline are confined to theory.js, the dedicated media generator, and GIF/PNG under gym/media. The baseline must be an ancestor on the same feature branch, from a completed successful push run of this workflow with all heavy steps successfully executed. Changes to CI itself invalidate earlier baselines. Missing history, unavailable API, cancelled or skipped heavy checks, or no compatible baseline fall back to Full CI. The search is bounded to the latest 100 successful runs. Superseded feature push runs may be cancelled; a cancelled run never establishes a baseline. Unknown paths/history, code, tests, configuration, manual runs, all pull requests and main pushes require Full CI.

Both modes validate JavaScript, catalog and theory integrity, media references/dimensions and shared generator coverage for expanded Concurrency, presence of official Go source links, quiz structure, Guided Coding and offline cache consistency. Full CI additionally compiles Go kata and isolated runner fixtures, runs reference solutions and negative fixtures, and retains race detection for Concurrency reference solutions. Never merge a failed Full CI. Source-link presence is not evidence of semantic review.

No tests are removed. Fast CI measured 16–17 seconds on eligible pushes in December 2026. Full CI uses a bounded process pool (up to four workers by default, configurable with GOFORGE_TEST_WORKERS=1..8); each fixture has its own temporary directory, all results are aggregated, and any unexpected result fails CI. The separate compile check, reference and negative fixtures, and race detector are retained. Negative fixtures must actually execute and fail their named test; infrastructure failures do not count as expected failures. Full CI speed must be measured on a completed run.
