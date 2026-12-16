YOUR GAME NAME
==============

NAME YOUR GAME
- Open config.js and change "YOUR GAME NAME" to your game's name.
  That changes the title screen, the browser tab and the r1 install page.
- Open manifest.webmanifest and change "name" and "short_name" too,
  so the icon on a phone's home screen shows the same name.

RENAME CHARACTERS AND GEAR
- In config.js, under "names", change the name on the right side of any line.
  Example:  pig : "Pig",   ->   pig : "Sir Oinks",
  Keep the word on the left as it is.

ADD YOUR LOGO
- Put your logo picture in this folder (PNG with a see-through background works best).
- In config.js set:  logo: "logo.png",   (use your file's exact name)
- It replaces the big title text. To show both, set showNameWithLogo: true
- For the app icon too, replace the pictures in the icons folder with yours
  (same file names and sizes: 192x192, 512x512, 180x180, 32x32).

WHAT'S IN THIS FOLDER
- index.html, style.css, script.js   The game
- config.js                          Your game's name
- music-data.js                      Your music.mid, built in so it works offline
- lib/                               three.js (3D), the MIDI player and the QR maker
- icons/                             App icons
- manifest.webmanifest, sw.js        Install as an app on phones, play offline
- install.html                       QR code your rabbit r1 scans to install the game

PUT IT ONLINE (GitHub Pages)
- Upload the whole folder to your GitHub repo, as is.
- In the repo: Settings > Pages > Deploy from a branch > main > / (root) > Save.

INSTALL ON THE RABBIT R1
- Open https://YOUR-SITE/install.html on a computer or phone and scan the QR with the r1.
- If the r1 won't accept the "Creation QR", switch to "Plain link QR".

INSTALL ON A PHONE
- iPhone: Safari > Share > Add to Home Screen.
- Android: Chrome > menu > Install app.

WHEN YOU UPLOAD AN UPDATE
- Change the version on the first code line of sw.js (for example hopper-v2 to hopper-v3).
- For the r1, raise the Version on install.html by 1 and scan again.

CONTROLS
- Phone: tap or swipe up to hop, swipe left/right to dodge, swipe down to step back.
- rabbit r1: scroll wheel hops forward/back, side button hops, hold it to pause, swipes work too.
- Computer: arrow keys or WASD, Space hops, Esc pauses.
