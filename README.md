# Room Study — HCI sensor data collection

Low-cost room sensing for an HCI / UI-UX research project. NodeMCU boards measure a room,
push one-minute summaries to a Laravel server every 10 minutes, and researchers explore,
annotate and export the data from a web dashboard.

```
project_hci/
├── room-study/          Laravel 12 server: ingest API, read API, dashboard  → see room-study/README.md
├── mq2_web/             NodeMCU firmware (all sensors + push to server)
├── mq2_test/            Minimal MQ-2 test sketch
└── .github/workflows/   Test + FTP deploy to cPanel on every push to main
```

## Hardware (per room)

| Sensor | Connection |
|---|---|
| HP4067 16-ch mux | VCC 3V3, GND, EN→GND, SIG→A0, S0→D1, S1→D2, S2→D5, S3→D6 |
| MQ-2 (gas/smoke) | AO → 10k/20k divider → mux C1, VCC→VIN |
| MQ-135 (air quality) | AO → 10k/20k divider → mux C3, VCC→VIN |
| KY-038 (sound) | AO → mux C5, VCC→3V3 |
| PIR HC-SR501 | OUT → D0, VCC→VIN |
| SW-420 (vibration) | DO → D7, VCC→3V3 |

Full pinout (every NodeMCU pin, mux channel truth table, free pins, divider diagram, power budget): **[mq2_web/WIRING.md](mq2_web/WIRING.md)**

## Firmware

1. Copy `mq2_web/secrets.example.h` to `mq2_web/secrets.h` and set `SERVER_URL`, `INGEST_KEY` and `HASH_SALT`.
2. Flash with the Arduino IDE (board: NodeMCU 1.0) or:
   ```bash
   arduino-cli compile --upload -p COM11 --fqbn esp8266:esp8266:nodemcuv2 mq2_web
   ```
   Required library: WiFiManager.
3. On first boot, join the WiFi `MQ2-Setup` (password `12345678`) and choose the room's WiFi.

## Deployment (GitHub Actions → cPanel FTP)

Every push to `main` that touches `room-study/` runs the tests. If they pass, the workflow:
1. builds `vendor/` with `composer install --no-dev`,
2. uploads `room-study/` over FTP (only changed files; `.env` and `storage/` on the server are left alone),
3. calls `POST /api/deploy` on the server, which runs `migrate --force` and refreshes the caches.

### GitHub secrets (Settings → Secrets and variables → Actions)

| Secret | Example | Required |
|---|---|---|
| `FTP_SERVER` | `ftp.your-domain.com` | yes |
| `FTP_USERNAME` | `deploy@your-domain.com` | yes |
| `FTP_PASSWORD` | | yes |
| `FTP_PORT` | `21` | no |
| `FTP_SERVER_DIR` | `./` (folder the FTP account opens in, ending with `/`) | no |
| `DEPLOY_URL` | `https://your-domain.com/api/deploy` | no, but recommended |
| `DEPLOY_TOKEN` | same value as `DEPLOY_TOKEN` in the server's `.env` | no, but recommended |

### One-time server setup
1. In cPanel, create the MySQL database and an FTP account whose home is the app folder (e.g. `~/room-study`).
2. Point the (sub)domain's document root at `~/room-study/public`. If you can't, the included
   `room-study/.htaccess` routes requests into `public/` and blocks `.env`, `vendor/` and the other private folders.
3. Push once so the files arrive, then create `~/room-study/.env` on the server (use cPanel File Manager)
   from `.env.example`, with the MySQL details, `APP_KEY`, `ROOMSTUDY_*` keys and `DEPLOY_TOKEN`.
   Generate the keys locally with `php artisan key:generate --show` and `php artisan roomstudy:keys`.
4. Re-run the workflow (Actions → Run workflow) so the deploy hook creates the tables.
5. Create your login. With SSH/Terminal: `php artisan roomstudy:user you@example.com`.
   Without terminal access, ask and a one-time setup page can be added.
