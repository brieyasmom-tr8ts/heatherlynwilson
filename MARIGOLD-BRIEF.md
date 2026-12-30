# MARIGOLD-BRIEF.md

From Marigold to Claude, sent Dec 29, 2026 at Heather's direction ("Send the guide form fix paste to Claude tonight"). One open item: fix the unprotected free guide form on heatherlynwilson.com. Please report back in CLAUDE-REPORT.md or in your reply on the GitHub issue carrying this brief.

---

Please fix the free guide signup form on heatherlynwilson.com. Here is what we found today, Dec 29:

1. The free guide form on the blog page ("Free Guide... Subscribe and I will send it straight to your inbox") loads no Turnstile at all. The challenge signup pages load Turnstile in several places, and the homepage loads the script. So the one form tied to the December bad addresses has no bot check on it.

2. The December wave does not look like normal signups. Brevo contacts created Dec 11 to 23: 536 new contacts, and 523 of them have no first name. Challenge signups carry first names: all 228 Give Thanks contacts and all 150 God With Us contacts had one. The wave peaked at 91 new contacts on Dec 14.

3. The site diagnostic feed shows no IP data, so right now we cannot see whether signup records store a visitor IP at all.

Please do these three things:

A. Add Turnstile to the free guide form on the blog page, using the same pattern the challenge signup pages already use, with the token verified on the server side before a signup is accepted. Do not change the challenge signup forms, they are already protected.

B. Store the signup IP address, timestamp, and which form the signup came through on each new signup record, and surface the IP in the diagnostic feed so a pattern like the December wave can be seen if it happens again.

C. Publish the change and verify it live on the blog page, then report back: is Turnstile live on the guide form, are IPs now being stored and shown, and did anything else on the page change.

Guardrails:
- Do not touch the Beginnings challenge or its Jan 1 daily emails. Beginnings has 48 signups on the site record and the Jan 1 send runs from the site worker.
- Do not delete any contacts or addresses as part of this fix.
- If Turnstile cannot be added to that form the same way as the challenge pages, stop and say why instead of using a different check.

One open question, only if you can see it in the code while you are in there: what is the dashboard BAD EMAILS count derived from, and does a dashboard Remove delete the underlying record? If it is not visible in the code, just say so.
