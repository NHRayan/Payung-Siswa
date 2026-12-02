# Kit link broken

Author: Nahid Hasan Rayan (NHR)

A URL in the student kit (checklists, guides) is dead, redirects, or changed its content.

**How you notice:** the weekly `link_health` cron step — it is SSRF-hardened and does hash-based change detection — flips the kit item's `link_state` to `broken` or `changed`, which surfaces in the digest (broken kit links count) and in admin health's `brokenKitLinks`. The item also stops being trusted: changed content forces `needs_verification`.

**Do:**

1. Confirm in the admin kit list which item flipped (`link_state` + the last `link_checks` row: `http_status`, `final_url`, `content_hash`).
2. Visit the URL yourself. Three cases:
   - **Truly dead** (404/410): find the new official page, update the kit item's URL and `source_title` in the admin editor.
   - **Redirect** (`redirected`): the final URL is recorded — update the item to point at `final_url` directly so students do not bounce.
   - **Content changed** (`changed`): the page lives but says something different — re-read it, update the summary, and re-verify. If the change contradicts a rule, that is the [bad rule published](bad-rule-published.md) path, not just a link fix.
3. Republish the kit (`publish_kit` / the admin button) so the public snapshot carries the fix. Publishing refuses items without a `source_title` — keep sources honest.
4. The next weekly link-health run re-checks everything and the digest alert clears.

**Confirm:** admin health shows `brokenKitLinks: 0` after the next weekly run, and the kit snapshot version incremented.
