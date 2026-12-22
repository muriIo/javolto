---
status: accepted
---

# Installable web app instead of a native app

The app is a web app (PWA) that each of us adds to the home screen, and it works offline. It is built with React, TypeScript and Vite, and saves to the browser's IndexedDB database. We chose this over Expo because a lasting native install on an iPhone needs a US$99/year Apple membership, while a web app is free, updates itself and is one codebase to test.

## Considered options

- **Expo with a paid Apple account:** vibration on both phones and sturdier storage, but it has a yearly cost, device registration and builds to renew.
- **Expo with free Apple signing:** the app stops working every 7 days.
- **Expo Go:** follows only the latest SDK and can't load custom native code. Expo advises against it for real projects.

## Consequences

- **No reliable vibration on iPhone.** Game feel must come from animation and sound. Vibration is an extra on Android.
- **Removing the icon can delete the saves,** so backups matter (ADR-0004). Installed web apps are [exempt from Safari's 7-day storage limit](https://webkit.org/tracking-prevention/), but a normal Safari tab is not. The app must ask to be installed before the first save, and must request persistent storage.
- **It needs static hosting over HTTPS.** Anyone with the link can open the app, but saves never leave the phone.
- **Changing the site's address loses access to existing saves,** because browsers store data per address. Pick the address once.
