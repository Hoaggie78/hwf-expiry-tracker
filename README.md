# Expiry Tracker

**Never get caught with an expired insurance certificate, license or permit again. One list, colored by what's due, with reminders drafted for you 30 and 14 days ahead.**

A free Google Sheet for contractors, property managers, restaurants and any small business that has to keep track of expiring paperwork: subcontractors' insurance certificates (COIs), contractor and business licenses, health permits, food handler cards, vehicle registrations, leases. Each morning it drafts a polite reminder to whoever needs to renew, and tells you the day something expires.

*Made by [Hoagie Work Force](https://hoagieworkforce.com), hands-on AI and automation help for small businesses in Humboldt County, California. The businesses and policies in this guide are made up.*

---

## Contents

1. [The problem this fixes](#1-the-problem-this-fixes)
2. [What it does (and doesn't do)](#2-what-it-does-and-doesnt-do)
3. [What you'll see](#3-what-youll-see)
4. [Before you start](#4-before-you-start)
5. [Set it up, step by step](#5-set-it-up-step-by-step)
6. [If something goes wrong](#6-if-something-goes-wrong)
7. [Questions people ask](#7-questions-people-ask)
8. [Safety and privacy](#8-safety-and-privacy)
9. [Ask Claude or ChatGPT for help](#9-ask-claude-or-chatgpt-for-help)
10. [Want it done for you?](#10-want-it-done-for-you)
11. [For builders](#11-for-builders)

---

## 1. The problem this fixes

- A remodeling trade article describes an office manager who built an Excel sheet just to flag when each subcontractor's insurance is due. ([JLC](https://www.jlconline.com/remodeling/keep-record-of-subcontractors-insurance/))
- Property managers ask each other how they track vendor insurance expirations. ([BiggerPockets](https://www.biggerpockets.com/posts/7337269))
- A spreadsheet alone doesn't ask subs for new certificates, follow up, or send renewal reminders. ([Billy](https://billyforinsurance.com/resources/coi-tracking-excel-spreadsheet-limitations/))

An expired certificate on a job site, or an expired health permit at inspection, is an expensive surprise. **Expiry Tracker turns the list into reminders.**

---

## 2. What it does (and doesn't do)

**It does:**

- Keep one **Documents** list: who, what (pick from the list or type your own), number, expiry date, their email, coverage or notes, a link to the document, and whether to remind them.
- Show a **Status** tab, soonest first:

  | Status | Color |
  |---|---|
  | **EXPIRED** | red |
  | **Expires in N days** (at or under your second reminder) | pink |
  | **Coming up** (at or under your first reminder) | yellow |
  | OK | |

- **Every morning at 7:**
  - a reminder to the holder **30 days** and **14 days** before (you choose the days)
  - a note to **you** on the day it expires, and once if it's already expired
  - **Saved in your Gmail Drafts** to check and send, or sent automatically if you choose
  - Each reminder goes **once**. If a day is missed, it goes the next morning. When you enter a renewal (new date), reminders start fresh.
- Optionally include a link where they send the new document (a Google Form or shared folder).
- Update the Status tab as soon as you edit.

**It doesn't:**

- Check coverage amounts or whether a policy is valid. That's your insurance agent or contract.
- Look up licenses with the state. (California contractors: check status at [cslb.ca.gov](https://www.cslb.ca.gov).)
- Store the documents. Link to them in Google Drive.
- Cost anything.

---

## 3. What you'll see

**Status** (sample contractor, Dec 3):

| Who | What | Expires | Days left | Status |
|---|---|---|---|---|
| Coast Plumbing | General liability insurance | 2026-11-27 | -6 | **EXPIRED** |
| Our company | Vehicle registration | 2026-12-03 | 0 | **Expires today** |
| Redwood Electric | Workers' comp insurance | 2026-12-17 | 14 | **Expires in 14 days** |
| Redwood Electric | General liability insurance | 2027-01-01 | 29 | Coming up (29 days) |
| North Coast Drywall | General liability insurance | 2027-03-08 | 95 | OK |

**A reminder draft:**

> **Your workers' comp insurance expires December 17, 2026**
>
> Hello, our records show your workers' comp insurance #WC-88812 expires on December 17, 2026 (14 days from now). Please email the new one to office@example.com. Thank you! Sample Builders

---

## 4. Before you start

- [ ] **A Google account** (the Gmail you use with subs and vendors).
- [ ] **Your list:** who, what, expiry date, and their email. The certificates or licenses themselves help; see [section 9](#9-ask-claude-or-chatgpt-for-help).
- [ ] **About 15 minutes.**

No coding. Every step says exactly what to click.

---

## 5. Set it up, step by step

1. Go to **[sheets.new](https://sheets.new)** and name it **Expiry tracker**.
2. Click **Extensions → Apps Script**. Click in the code, press **Ctrl+A** (**⌘+A** on a Mac) and delete it.
3. Open **[ExpiryTracker.gs](dist/ExpiryTracker.gs)**, click **Copy raw file** (two squares, top right), paste it in, and click **Save**.
4. Close that tab and **reload the sheet**. An **Expiry tracker** menu appears next to **Help**.
5. Click **Expiry tracker → Set up (first time)**:
   1. **Authorisation required** → **OK** → pick your Google account.
   2. **"Google hasn't verified this app"** → **Advanced** → **Go to … (unsafe)**. It's your own script; see [section 8](#8-safety-and-privacy).
   3. Tick **Select all**, click **Continue**, then **Expiry tracker → Set up (first time)** again.
6. **Settings:**
   - your business name and email
   - when to remind (30 and 14 days to start)
   - an optional link where people send new documents
   - **Reminder emails: Draft** to start
7. **Documents:** one row per certificate, license or permit. For your own documents (no one to remind), set **Remind them?** to **no**. You still get the note on the day.

**Want to see it first?** Click **Expiry tracker → Load sample documents (demo)**.

**Every morning:** check **Gmail → Drafts**, read and send. When a new certificate arrives, update the **Expires** date (and the link).

---

## 6. If something goes wrong

| What you see | What it means | What to do |
|---|---|---|
| "no expiry date, or one the sheet can't read" | The Expires cell is empty or unclear. | Type it like 2026-12-31. |
| No reminder drafts | Reminder emails is Off; no email on the row; Remind them? is no; or nothing is due. | Check Settings and the row. Use **Make today's reminders now** to test. |
| You renewed but it still says EXPIRED | The Expires date wasn't updated. | Change it to the new date. |
| You got two reminders for one document | The row's position changed (rows inserted above it), so it looked new. | Harmless. Add new rows at the bottom. |
| No **Expiry tracker** menu | Not reloaded, or script not saved. | Reload; check Extensions → Apps Script. |
| "Google hasn't verified this app" | Normal for your own script. | **Advanced → Go to … (unsafe)**, tick **Select all**, **Continue**. |
| "Authorisation required" again, on a later menu item | Not every permission was ticked the first time, so Google asks for the missing one when it's first needed. | Click **OK** and **Continue**, then run the menu item again. It stops once all permissions are given. |

Still stuck? Email **contact@hoagieworkforce.com** or call or text **(707) 502-2302**.

---

## 7. Questions people ask

**Does it cost anything?** No.

**Can the AI read a certificate for me?** Yes. Give the certificate to the free helper (section 9); it returns one row per policy. Paste them into the **Certificate import** tab, check them against the certificate, then **Expiry tracker → Bring in certificate rows**. New policies are added and renewals update the existing row.

**Can subs upload their certificate?** Make a Google Form with a file upload question, and paste its link into **Link where they send the new one**. Reminders will include it.

**What about my own business license and permits?** Add them with **Remind them? = no**. You'll get the note on the day, and they show on Status.

**Can I remind earlier, like 60 days?** Yes. Change the reminder days on Settings.

**Food handler cards for staff?** Yes. One row per employee, with **What = Food handler card**.

---

## 8. Safety and privacy

- **Everything stays in your Google account.** Hoagie Work Force can't see it.
- **Reminders start as drafts**, so nothing goes out until you've read it.
- **Don't store Social Security or full driver's license numbers** here. A policy or license number is enough.
- **What the script can do:** read and write this sheet, write Gmail drafts (or send, if you choose), and run once a morning. You can read every line in [`dist/ExpiryTracker.gs`](dist/ExpiryTracker.gs).
- **Why Google says "unverified":** Google only verifies apps published for the public. A script you paste into your own sheet never is.

---

## 9. Ask Claude or ChatGPT for help

Add the free **Expiry Tracker helper** to Claude or ChatGPT. **Paste or upload a certificate of insurance** and it pulls out every policy, number, date and limit as rows for your Documents tab, and tells you if you're missing as additional insured. It also turns your subs spreadsheet into rows and writes polite renewal requests. Two-minute instructions: **[ai/README.md](ai/README.md)**.

---

## 10. Want it done for you?

**Hoagie Work Force** can set up an upload form that files certificates in Google Drive and updates the sheet by itself, add scheduled license checks, and track several locations.

It's an **HWF-101 "Take a chore off your plate"** job: a fixed price agreed in writing first, with 30 days of free fixes.

**[Book a free session](https://hoagieworkforce.com/#contact)** · call or text **(707) 502-2302** · **contact@hoagieworkforce.com**

---

## 11. For builders

| File | What it does |
|---|---|
| `src/Core.js` | Reading documents, days left and status, and the notice plan (two holder reminders with a "no double-send on late start" rule, owner notice on the day, once-only keys that reset on renewal). Unit-tested. |
| `src/Sheet.js` | Menu, tabs, dropdowns, `onEdit` refresh, the 7 a.m. trigger, Gmail drafts (or send), sent-keys in Script Properties. |
| `src/Sample.js` | Made-up documents dated relative to today. |
| `dist/ExpiryTracker.gs` | The one file to paste (`npm run bundle`). |
| `ai/` | Claude skill and ChatGPT GPT (`npm run build-ai`). |

```sh
npm test
```

Issues and pull requests are welcome.

## License

[MIT](LICENSE): free for anyone to use, change and share, including in a business.
