# Zlix Tours

One website to run tours sold on GetYourGuide. It has three pages:

- **Check-in** opens first. It shows each day's tours, guests, transport tickets and guest messages, with buttons to check in, call, or text on WhatsApp.
- **Monthly** shows what a month has earned, has booked and is likely to reach, with a goal and a control panel.
- **All time** adds up every booking, cancellation, tour and forint since the first one.

There is no server. Gmail is read directly in your browser with read-only access, and everything is saved on the device you use. No guest or booking data is stored in this repository.

## Put it online

1. In this repository open **Settings > General > Danger Zone** and make it public. GitHub Pages needs a public repository on the free plan.
2. Open **Settings > Pages**. Under Source choose **Deploy from a branch**, then **main** and **/ (root)**, and save.
3. After a minute or two the site is at https://estiuk726.github.io/zlix-check-in/

## Connect Google (once)

1. Go to https://console.cloud.google.com and create a project, for example "Zlix check-in".
2. Under **APIs & Services > Library**, find **Gmail API** and enable it.
3. Open **Google Auth Platform** and fill in the app name and your email. Choose **External** as the audience, leave it in **Testing**, and add the Gmail address that gets your GetYourGuide emails as a test user.
4. Under **Clients**, create a client of type **Web application**. Under **Authorized JavaScript origins** add `https://estiuk726.github.io` with nothing after it.
5. Copy the **Client ID** (it ends in `.apps.googleusercontent.com`). Paste it into the site when it asks, or put it in `config.js` so every device has it.

The client ID is not a secret. Never put the client *secret* in this repository; the site doesn't need it.

Google shows an "unverified app" notice because the app is only for you. Sign-in lasts about an hour, then you tap **Continue with Google** again.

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
- `base.js` is empty on purpose, so no booking data is published here.
- `bump.js` stamps a new version on the page. Run `node bump.js` before each commit so phones pick up changes at once.
- `phone.js` is libphonenumber-js (MIT), used to work out a guest's country from their phone number.
