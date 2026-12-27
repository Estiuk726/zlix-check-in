# Zlix Tours

One website to run tours sold on GetYourGuide. It has three pages:

- **Check-in** opens first. It shows each day's tours, guests, transport tickets and guest messages, with buttons to check in, call, or text on WhatsApp.
- **Monthly** shows what a month has earned, has booked and is likely to reach, with a goal and a control panel.
- **All time** adds up every booking, cancellation, tour and forint since the first one.

Sign in once and the site stays connected to Gmail, with read-only access. A small server in a private Supabase project keeps that connection (encrypted) and the last 30 days of notifications. Bookings and check-ins are saved on the device you use. No guest or booking data is stored in this repository.

## Put it online

1. In this repository open **Settings > General > Danger Zone** and make it public. GitHub Pages needs a public repository on the free plan.
2. Open **Settings > Pages**. Under Source choose **Deploy from a branch**, then **main** and **/ (root)**, and save.
3. After a minute or two the site is at https://estiuk726.github.io/zlix-check-in/

## Set up the login (once)

1. Go to https://console.cloud.google.com/auth/overview/personal, create a new project and choose **Web application**. Personal mode works only for your own Google account and needs no review by Google.
2. As the redirect URI, enter `https://hfwpyegajbniuwraddly.supabase.co/functions/v1/zlix/callback`.
3. Copy the client ID and client secret. Google shows the secret only once.
4. In the same project, turn on the **Gmail API**.
5. In Supabase, open **Edge Functions > Secrets** and add `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and `OWNER_EMAIL` (the Gmail address that gets the GetYourGuide emails, the only one that can sign in).

Never put the client secret in this repository or in a message. Until these are saved, the site uses the older sign-in, which lasts about an hour.

To disconnect, tap the bell, then **Sign out**. When the last device signs out, the server deletes the connection and the notifications.

The first visit on each device reads all your older booking emails once: the next tour's guests first, then the month you open, then the rest in the background. Google limits how much Gmail a site can read per minute, so the full history can take about four minutes. After that it only looks for new emails: every 45 seconds for guests and messages, every 5 minutes for money.

## Transport tickets

For guests who booked transport with you, tap **Handed over** when you give the ticket. For guests who didn't, tap **Manages own ticket** once you've told them. The counter at the top shows the tickets you still need to hand out.

## Change a tour's colour or name

Edit the `TOURS` list at the top of `core.js`.

## Files

- `core.js` has shared helpers, tour colours and exchange rates.
- `parse.js` turns the emails into bookings. Check it with `node test.js`.
- `source.js` reads Gmail: bookings, guest messages, invoices and payments.
- `data.js` builds the booking history used by Monthly and All time.
- `checkin.js`, `monthly.js` and `alltime.js` are the three pages. `main.js` switches between them and keeps them up to date.
- `notes.js` is the bell and its list. `sw.js` shows notifications when the site is closed.
- `server/` is the Supabase server: `setup.sql` for its tables and `index.ts` for the `zlix` function.
- `base.js` is empty on purpose, so no booking data is published here.
- `bump.js` stamps a new version on the page. Run `node bump.js` before each commit so phones pick up changes at once.
- `phone.js` is libphonenumber-js (MIT), used to work out a guest's country from their phone number.
