WA Web - WhatsApp Web wrapper with background notifications

BUILD
 1. Open this folder in Android Studio and let Gradle sync.
 2. Build > Build Bundle(s)/APK(s) > Build APK(s).
 3. Copy app-debug.apk to the phone and install it (allow "install unknown apps").

FIRST RUN
 - Allow notifications and the battery-optimisation exemption when asked.
 - Scan the QR code: WhatsApp on your main phone > Linked devices > Link a device.
 - Leave the app with Back or Home. Do NOT swipe it away from recent apps.

BUILD ON GITHUB (no Android Studio needed)
 - Push this folder's contents to a GitHub repo (main branch).
 - The workflow in .github/workflows/build.yml runs automatically.
 - Download the APK: repo > Actions > latest run > Artifacts > WA-Web-apk.
 - Tag a version (git tag v1.0 && git push --tags) to also get the APK on the Releases page.

NOTES (v1.1)
 - Hamburger (top-left) opens Settings full screen; Back / the arrow closes it.
 - Bottom glass dock: Chats, Calls, Stories (status). Only shown on the main lists.
 - Calls open in their own full-screen window; Back sends the app to the background WITHOUT ending the call.
 - Browser masking: mask.js (JS) + client-hints/X-Requested-With masking (MainActivity.maskNetworkIdentity).
 - Debug: chrome://inspect > the WebView > Console: __waDebug()  and  __waDump()
