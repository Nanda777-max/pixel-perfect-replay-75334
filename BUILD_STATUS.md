# Noticeboard, reviews and work enquiries: build status

Last updated: 23 December 2026

The website stays on GitHub Pages. GitHub can only serve files, so a small, separate service on Netlify does the two things it can't: saving messages and sending emails.

| | |
|---|---|
| Built and tested on this computer | Yes |
| Netlify account connected | **Not yet**: needs the owner, see "Setup" |
| Real email delivery tested | **Not yet**: needs a Resend account |
| Real online storage tested | **Not yet**: needs Netlify |
| What visitors see until then | "The noticeboard isn't open yet", with the social links. No broken forms. |

## Setup (owner)

Do these in order. Nothing here needs a payment card on the free plans.

### 1. Push the code
Netlify reads the project from GitHub, so the latest version has to be there first.

### 2. Get an email key from Resend
1. Sign up at <https://resend.com/signup> **with the Gmail address that should receive the notifications**. Without a domain of your own, Resend only delivers to the address you signed up with.
2. Open <https://resend.com/api-keys>, create a key with sending access only, and copy it. It is shown once.

### 3. Make your owner key
This is your private password for removing messages. Run this, and save the result in a password manager:

```
node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"
```

### 4. Create the Netlify project
1. Sign up at <https://app.netlify.com/signup> with GitHub.
2. Choose **Add new project**, then **Import a Git repository**, then GitHub, then `pixel-perfect-replay-75334`. The build settings fill themselves in from `netlify.toml`; leave them as they are.
3. Add these environment variables, for the **Production** context only if it offers a choice. Mark the two keys as secret.

| Name | Value |
|---|---|
| `RESEND_API_KEY` | The key from step 2 |
| `NOTIFY_EMAIL` | The Gmail address from step 2 |
| `OWNER_KEY` | The key from step 3 (at least 24 characters) |

4. Publish. If you add or change a variable later, publish again for it to take effect.
5. **Make the project public.** New Netlify accounts start projects as private, and then visitors' notes would be refused.

### 5. Connect the website
Put the Netlify address (such as `https://something.netlify.app`) in `boardApi` in `src/content/site.ts`, then push. The board opens on the live site about two minutes later.

### 6. Test it for real
Post a note, open the site on another device, check the email arrived (look in Spam the first time), then remove the note using the link in that email.

## Limits and cost (checked 23 December 2026)

- **Netlify Free:** $0, with a hard limit of 300 credits a month. When they run out, the noticeboard pauses until the next month; the website itself is not affected, and nothing is charged.
  - Each publish of the service costs 15 credits. `netlify.toml` skips publishing when a push doesn't touch the service, so ordinary website changes cost nothing.
  - Running the service costs 10 credits per GB-hour, 2 per 10,000 requests and 20 per GB sent. A personal site should use only a few a month.
- **Netlify Blobs** (the storage): no separate charge or storage quota is listed; it works through the functions above.
- **Resend Free:** 100 emails a day and 3,000 a month. Over that, messages are still saved and the emails go out later.
- No paid service was added.

## How it works

- `netlify/functions/`: the web addresses. `notes` and `reviews` can be read and posted to, `enquiries` can only be posted to, `owner` needs the owner key, and `housekeeping` runs every hour.
- `netlify/board/`: the rules, storage and emails. `src/lib/board.ts`: limits and checks shared with the website's forms.
- **Notes** disappear after seven days: they stop being shown at once, and the hourly clean-up deletes them.
- **Contact emails** are kept apart from public messages and deleted as soon as the notification has been delivered. An email that can never be delivered is given up on after 90 days.
- **If an email fails**, the message is already saved, and the email is tried again every hour. Each one carries a delivery id, so Resend drops repeats for 24 hours.
- **Spam protection:** a hidden field that only bots fill in; three notes per ten minutes, and two reviews or three enquiries an hour, per visitor; a request limit on Netlify's side; repeated messages are posted once; web links and code are refused in public messages. Visitors' network addresses are only stored scrambled, for about a day.

## Removing messages (owner only)

- **From the email:** every notification about a note or review has a "Remove it from the website" link. It asks before removing. Anyone holding that link can remove that one message, so don't forward those emails.
- **From this computer:** `npm run noticeboard` asks for the owner key, lists everything, and removes what you choose by number. It also shows any emails still waiting, including work enquiries.

## Tests

Run on this computer against Netlify's own local emulator, with a pretend email provider. The website was a real GitHub Pages build talking to the service from a different address, as it will when live.

| # | Check | Result |
|---|---|---|
| 1 | A visitor can open the noticeboard (3D corkboard, home page, menu) | Passed |
| 2, 3 | A note can be posted and appears on the board | Passed |
| 4 | A different browser sees the same note | Passed locally |
| 5 | Posting triggers one email with name, message, contact, time and link | Passed with the pretend provider. **Real delivery not tested.** |
| 6 | Notes older than seven days are hidden | Passed |
| 7 | Expired notes are deleted by the clean-up | Passed locally |
| 8 | Visitors can't edit or delete | Passed |
| 9 | The owner can remove messages: email link and `npm run noticeboard` | Passed |
| 10 | Reviews are public | Passed |
| 11 | Work enquiries stay private | Passed |
| 12 | A failed email doesn't lose the message, and is sent later, once | Passed |
| 13 | Works at desktop and phone size (emulated) | Passed. Not tried on a real phone. |
| 14 | No secret keys in the website files or the repository | Passed |

Automatic tests: `npx vitest run`, 148 passing. They use Netlify's local storage server, whose "save only if new" isn't a single step like the real one, so the tests queue those writes.

## Outstanding

- [ ] Owner: the setup steps above.
- [ ] Real email delivery, real online storage, and Netlify's own request limits and hourly schedule: test once connected.
- [ ] The copy of the site hosted by Lovable can't use the board unless its address is added to an `ALLOWED_ORIGINS` variable on Netlify (several addresses are separated by commas).
- [ ] The old guestbook table is still in the Lovable database, unused. It had no visible notes on 23 December 2026; notes waiting for approval can only be seen in Lovable.
- [ ] `AGENTS.md` still describes the old guestbook ("database-backed limit"). Worth updating so that Lovable doesn't bring it back.
