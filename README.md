# Zlix Tours

One website to run tours sold on GetYourGuide. It has three pages:

- **Check-in** opens first. It shows each day's tours, guests, transport tickets and guest messages, with buttons to check in, call, or text on WhatsApp.
- **Monthly** shows what a month has earned, has booked and is likely to reach, with a goal and a control panel.
- **All time** adds up every booking, cancellation, tour and forint since the first one.

Sign in once and the site stays connected to Gmail, with read-only access. A small server in a private Supabase project keeps that connection, reads each GetYourGuide email once, and stores the bookings and guest messages encrypted. Devices only collect what is new. Check-ins, ticket marks and notes are shared between your signed-in devices, also encrypted. No guest or booking data is stored in this repository.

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

Never put the client secret in this repository or in a message. 
To disconnect, tap the bell, then **Sign out**. When the last device signs out, the server deletes the connection, the bookings and the notifications. Your costs, check-ins and the list of served guests stay. **Other devices** in the same place signs out every device except the one you hold, for example when a phone is lost.

Costs and check-ins are copied every night and kept for 30 days, in `zlix.marks_backup`. They are encrypted with a key made from the client secret, so keep that secret the same.

## Guests you have served

Every hour the server writes the guests of finished tours to one table. In Supabase open **Table Editor**, choose the schema **zlix** and open **served_guests**. It is readable there without the site, so only share your Supabase login with people who may see guest details.

The server reads your older emails once, which takes about 15 minutes after the first sign-in. After that it checks Gmail every minute. An open page collects anything new every 20 seconds, and **Refresh** checks Gmail at once.

## Transport tickets

For guests who booked transport with you, tap **Handed over** when you give the ticket. For guests who didn't, tap **Manages own ticket** once you've told them. The counter at the top shows the tickets you still need to hand out.

## Change a tour's colour or name

Edit the `TOURS` list at the top of `core.js`.

## Files

- `core.js` has shared helpers, tour colours and exchange rates.
- `parse.js` turns the emails into bookings. Check it with `node test.js`.
- `store.js` signs in, collects what is new from the server and saves it on the device.
- `marks.js` saves check-ins and shares them between devices.
- `costs.js` adds up transport tickets (500 forint per guest who booked with transport), guide payments and other costs.
- `data.js` works out every booking from those records.
- `checkin.js`, `monthly.js` and `alltime.js` are the three pages. `main.js` switches between them and keeps them up to date.
- `notes.js` is the bell and its list. `sw.js` shows notifications when the site is closed.
- `server/` is the Supabase server: the `setup` files for its tables, `index.ts` and `parse.js` for the `zlix` function, and `marks.ts` for `zlix-marks`.
- `bump.js` stamps a new version on the page. Run `node bump.js` before each commit so phones pick up changes at once.
- `phone.js` is libphonenumber-js (MIT), used to work out a guest's country from their phone number.

## Tickets you buy for a guest

A guest without a ticket has two buttons: **Manages own** and **I buy it**. With the second, the guest owes you 500 Ft per ticket until you press **Paid me back**. Once the tour is over, unpaid tickets are listed under **Owed to you** on the Check-in page. None of this changes earnings or costs.

## The evening message

At 22:00 in Budapest the server sends one notification about tomorrow: each tour with its guests and tickets. Nothing is sent when there are no tours.

## Text everyone

The speech bubble next to the date opens a box for one text to all guests of that day, or of one tour. It opens each guest's WhatsApp chat with the text ready; you press send. `[name]` becomes the guest's first name. The text stays on your device.

## Done

**Done** puts away a message or a notice on all your devices, with a few seconds to undo. If the guest writes again, it comes back. The messages stay under **Details** on the guest's card.

## Reviews

The rating is the plain average of every review GetYourGuide has emailed. A review sent twice counts once. The target is changed with − and +, and the page shows how many 5-star reviews in a row reach it: (target × reviews − stars) ÷ (5 − target), rounded up. GetYourGuide's own number can differ a little.

## Guides

The person button next to the date opens **Guides**. Add a guide by name to get a password, which is shown once, and send it with the link. Then choose the day and switch the guide on: for all tours or one of them, with or without the guests' phone numbers. A guide opens `guide.html`, types the password, and can only check in guests, mark no-shows and hand over tickets for the days you switched on. Access ends when that day ends, or at once when you switch it off, make a new password or remove the guide. Guides never see prices, messages or notes. Their check-ins show in your app within seconds. `server/guide.ts` decides all of this on the server; `guides.js` is your side and `guide.js` theirs.
