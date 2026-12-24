# Zlix Tours check-in

A phone check-in list for tours sold on GetYourGuide. It reads the booking emails in your Gmail and shows each day's guests under their tour, each tour in its own colour.

There is no server. Gmail is read directly in your browser with read-only access, and check-ins are saved on the phone you use. No guest data is ever stored in this repository.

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

## Change a tour's colour or name

Edit the `TOURS` list at the top of `app.js`.

## Files

- `parse.js` turns the emails into a guest list. Check it with `node test.js`.
- `source.js` reads Gmail, including messages guests sent.
- `phone.js` is libphonenumber-js (MIT), used to work out a guest's country from their phone number.
- `app.js`, `style.css` and `index.html` are the page.
