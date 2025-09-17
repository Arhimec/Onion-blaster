# Onion Blaster — Header + Leaderboard
- Header shows stats and buttons: Play, Settings, Leaderboard, Quit + User address field.
- Body hosts the game canvas.
- Settings and Leaderboard open as modals.
- On Game Over, a POST is sent to /api/score; server writes/updates leaderboard.json.

## Run
cd /games/shooter
unzip -o onion-blaster-header.zip -d /games/shooter
npm install
PORT=3007 npm start
# open http://<SERVER_IP>:3007

Note: Writing to leaderboard.json requires the included Node server. A static server like python http.server cannot save files.
