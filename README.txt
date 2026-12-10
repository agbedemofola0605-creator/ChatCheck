CHATCHECK FINAL PACKAGE

Files:
- index.html: the app
- manifest.webmanifest: installable app details
- service-worker.js: offline app shell
- icons/: app icons

IMPORTANT: To install as a proper Android app, host the contents of this folder on an HTTPS website. Service workers and PWA installation do not work reliably when opening index.html directly as a local file.

Privacy: analysis is performed in the browser. History stores summary statistics only in this browser's local storage, not the original chat text.
