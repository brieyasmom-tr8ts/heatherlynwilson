# What Is Built on HeatherLynWilson.com

Plain-language inventory of the site, written for pasting into ChatGPT or any
other tool that needs context for branding and content work. No secrets or
credentials belong in this file. Keep it current when notable features ship.

Last updated: September 26, 2026

---

The site: a static website for author/speaker Heather Lyn Wilson. Brand positioning: KNOW → GO. Tagline: "Know the Word. Go live it." First know what God's Word says, then let it shape how you live. The challenges, Scripture memory, and blog help people KNOW; Heather's books, leadership, speaking, and GiveSendGo story show what it looks like to GO. Main pages: Home, About, Books (5 books), Speaking (topics + booking form), Listen (Heather's podcast appearances from 2021 on, grouped by year, newest first, linked from the menu and the Speaking page), Blog, Challenges hub, Contact, Favorites ("On My Kindle" bookshelf with book recommendations), Projects, plus a landing page for the upcoming book Built to Shine.

## Bible Challenges (the heart of the site)

Eight free challenges, each with its own signup page, all feeding one combined dashboard that participants access by magic link (no passwords):

1. Bible Reading Challenge — 7 reading tracks (full Bible in 31 days, New Testament, chronological, and four 90-day tracks). Evergreen, join anytime, pick any start date.
2. One Book Deep: James + Prayer (August) — read all of James daily for 31 days with prayer focus and journaling.
3. Hide It In Your Heart (September) — memorize the Beatitudes in 30 days. Pick your translation (NIV/NLT/ESV/KJV) and change it any time from the dashboard. Includes 8 practice games (fill the blanks, first letters, scramble, speed round, and more), a Speed round with saved high scores, Heather's own set of 8 visual memory cards (one per beatitude, shown on the dashboard, sent in that day's email, and printable as a set), and an original song "The Kingdom Way" with a built-in player and lyrics on the dashboard and signup page.
4. Around the Table (October) — family devotional, one Proverbs chapter a day.
5. Give Thanks (November) — one psalm a day plus gratitude list, or all 150 psalms in 30 days.
6. God With Us (December) — read the Gospels by Christmas, two tracks, with an advent scratch-off calendar.
7. ABC Bible Memory — 21 verses from A to Y over 8 weeks, a new one every two to three days, with review built into the schedule. Evergreen, join anytime, pick any start date.
8. 31 Days of Living Hope: 1 Peter (February 2027) — the second One Book Deep. Read all five chapters of 1 Peter every day for a month, writing down where you need the hope. Because it is its own challenge rather than a second option inside the James challenge, someone can read James and 1 Peter at the same time and finish each one separately.

Challenge features that exist for ALL challenges: daily emails at 6am with the day's reading, check-off tracking with streaks, one-tap catch-up for missed days, journaling saved to their account (the Bible reading challenge also has a My Journal view where every entry a reader has written can be reopened and edited in place), printable/PDF journals, completion certificates that only unlock once every day is marked, "start over" option, per-day Bible links (YouVersion + Bible Gateway) that resume where the reader left off, streak-saver emails at night if someone with a streak hasn't checked in, gentle comeback emails for quiet readers, and post-challenge follow-ups.

Archive and start again (December 2026): at the bottom of any challenge on the dashboard, a reader can choose "Archive this challenge" to set an unfinished one aside. Their check-ins and notes stay saved and that challenge's daily emails stop (they stay on the email list). Archived challenges show in an Archived section on the dashboard home with how far they got, and open to read every note they wrote. From there they can pick up where they left off (the day after the last one they checked off) or start fresh on Day 1, either way on a date they choose. Starting fresh keeps the old round, notes included, in Archived as a past attempt. Code: functions/api/challenge-archive.js, table challenge_archives, and the mailer skips archived challenges.

Community, beyond groups: a live feed showing who has just finished today's reading, a reflection board where readers post what stood out to them on a given day, and an anonymous prayer wall. Readers can also send in their own story through a Share Your Story page.

In the last week of any challenge, the dashboard shows a small "Coming next" card inviting the reader to save a spot in the next challenge. It moves on to the following challenge by itself, or Heather can pick which one from her admin. A quiet one-line Built to Shine note sits at the top of every dashboard.

On Give Thanks, each reader's three thanks a day grow into a word cloud on their dashboard, with the words they come back to most getting bigger, and the cloud prints at the top of their Thanksgiving list. Readers in a group can choose, day by day, to add their thanks to a shared group cloud, where words the group has in common grow biggest. It shows words only, never who wrote them.

Groups ("Do it with Friends"): anyone can start a group during signup or from the dashboard, invite by link or code, see each member's daily progress, group streaks, an encouragement wall, celebration states, shareable progress cards (1080x1080 images), and a group high-score leaderboard on the Beatitudes speed game. Daily emails show group status. Countdown (pre-challenge) dashboards also offer start/join group.

## Blog

78 posts live, with 39 more written and queued. Mostly reflections on Bible highlights. Auto-publishes Monday/Wednesday/Friday morning from a queued pipeline. Heather writes every post herself. Readers can comment (with moderation notifications to Heather), heart other people's comments, and like a post. The blog page has an All Posts tab showing every category together, newest first, alongside the category tabs. A video section ("Straight from My Bible Reading") hosts 14 short Vimeo videos with per-video share pages. RSS feed at /feed.xml.

## Email List

Subscribers choose their rhythm at signup: Every New Post (Mon/Wed/Fri) or Weekly Digest (one Monday email). The choice is stored and controls delivery. Blog emails and challenge emails are separate consents: joining a challenge only adds someone to the blog list if they tick an opt-in checkbox on the signup form. A free lead magnet ("Reading the Bible in a Month" guide) is offered via popup and some forms. Every email has one-click preference management: blog frequency, per-challenge emails, group notifications, unsubscribe. Volume is managed to stay within plan limits.

## Social Automation

Every blog post auto-posts to Facebook, X, and LinkedIn with branded images. A rotating promo system posts to all three platforms on non-blog days (Tue/Thu/Sat/Sun): books, community engagement questions, Built to Shine, and Bible challenges. Challenge launch weeks (7 days before through 3 days after each start) take over every promo slot. Other projects (Connectly, Tr8ts) are deliberately NOT auto-promoted; their pages stay on the site. A TEACH category exists for Heather-approved teaching posts (Scripture to action, everyday faith, leadership) and is only filled with content Heather supplies, never auto-generated. Saturday "gift post" series continues. Instagram is planned separately (not automated). Failures self-report by email. All links carry UTM tracking.

## Analytics

Full attribution system: every visitor, signup, and subscriber records where they came from (Facebook, Instagram, email, Google, etc., including UTM campaign tracking), state/country, device type. A private admin dashboard shows signups, conversion funnel, best posting hours, traffic sources, email open/click performance, group activity, video plays, song plays, launch team, contact inquiries, and upcoming queued content.

## Book Launch (Built to Shine)

A public book page at /built-to-shine with a Preorder on Amazon button and its own email list, so anyone can ask to hear when the book comes out. Separately, an invite-only launch team signup page (Heather hands that link out personally) and a password-protected manuscript reader where the team can highlight passages and leave notes, which flow to the admin dashboard. At the end of the manuscript, a Launch Team tab lets readers send a quote, a photo and video testimonials (with prompts to answer), gives them ready-to-copy social posts and the #BuiltToShine hashtag, and records their permission for Heather to use what they send. Heather's dashboard also shows who has opened the manuscript, how far each reader has got, and roughly how long they have spent reading. The launch team system is reusable for future books.

Readers can also order Heather's existing books direct through the site, which emails her the order.

## Planned / Upcoming

Public groups (join without knowing anyone). QR codes for speaking events.
