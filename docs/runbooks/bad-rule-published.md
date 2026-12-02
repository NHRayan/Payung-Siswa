# Bad rule published

Author: Nahid Hasan Rayan (NHR)

A published rule set version contains a wrong fine window, date, or threshold.

**How you notice:** a student problem report of type `wrong_rule`/`wrong_info`, or you spot it yourself in `/api/v1/rules/current`.

**Rules that cannot be broken:**

- **Never edit `public.rule_sets` history.** Migrations are append-only and so are rule versions — that is what makes the proof trail trustworthy.
- **Never edit an applied migration.**

**Do:**

1. Fix the draft (`public.rule_draft`, id 1) in the admin rules editor: correct the values and make sure every changed rule has its `source` filled. `publish_ruleset` refuses unsourced rules by design; do not work around it.
2. Publish a **new version** with a note (`POST /admin/rules/publish` or the admin UI). This creates version N+1; students pick it up on next config/rules fetch (60 s cache).
3. Publishing regenerates pending reminders on the next tick (reminder generation reads the current snapshot), so students on the old bad dates get corrected reminders automatically.
4. If the bad version told students wrong *amounts* (fines), the problem-report reply path is the honest fix: reply to reporters with the correction — the engine's answer was faithful to the bad source, and the correction goes out with the new version.

**Confirm:** `/api/v1/rules/current` shows the new version with `status: verified` where intended, and the rule-freshness error group (if any) resolves.
