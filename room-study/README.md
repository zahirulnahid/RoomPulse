<img src="public/icons/logo.svg" width="56" align="left" alt="">

# RoomPulse server

<br clear="left">

A Laravel 12 app that collects room sensor data for an HCI study. Each NodeMCU board pushes
one-minute summaries every 10 minutes. The app stores them in MySQL, shows a dashboard, and
serves an API for analysis.

## What gets recorded

| Table | One row per | Contents |
|---|---|---|
| `readings` | board × minute | MQ-2 / MQ-135 avg & max, sound avg & peak, PIR motion events & seconds, SW-420 vibration events, WiFi device count, RSSI |
| `wifi_scans` | board × 5 min | number of other devices on the WiFi (occupancy proxy) + anonymised device hashes |
| `annotations` | note | researcher ground truth: room, people, activity, free text |
| `devices` | board | auto-registered on first push; you set name/room in the dashboard |
| `ingest_logs` | push | debugging: who pushed, status, records inserted |

WiFi device MACs are hashed on the board (SHA-256 with a salt, first 12 hex characters).
Raw MAC addresses of phones and laptops never leave the board. Other sensor boards are
excluded from the count automatically.

## Run locally

```bash
composer install
cp .env.example .env && php artisan key:generate   # already done in this folder
php artisan migrate
php artisan roomstudy:user you@example.com "Your Name"   # prints a password
php artisan serve                                          # http://localhost:8000
php artisan test                                           # 10 API tests
```

## Deploy to a live server

### Shared hosting (cPanel)
1. Create a MySQL database and user in cPanel.
2. Upload the whole `room-study` folder *outside* `public_html`, for example `~/room-study`.
3. Point the domain or subdomain document root at `~/room-study/public`. If you can't change
   the document root, copy the contents of `public/` into `public_html` and fix the two paths
   in `public_html/index.php` to `../room-study/vendor/...` and `../room-study/bootstrap/...`.
4. Edit `.env`:
   ```
   APP_ENV=production
   APP_DEBUG=false
   APP_URL=https://your-domain.com
   APP_TIMEZONE=Asia/Dhaka

   DB_CONNECTION=mysql
   DB_HOST=localhost
   DB_DATABASE=your_db
   DB_USERNAME=your_user
   DB_PASSWORD=your_password

   ROOMSTUDY_INGEST_KEY=...   # php artisan roomstudy:keys
   ROOMSTUDY_READ_TOKEN=...
   ROOMSTUDY_HASH_SALT=hci-room-study-2026
   ROOMSTUDY_AUTO_REGISTER=true
   ```
5. In cPanel Terminal or over SSH:
   ```bash
   composer install --no-dev --optimize-autoloader
   php artisan migrate --force
   php artisan roomstudy:user you@example.com "Your Name"
   php artisan config:cache && php artisan route:cache
   ```
6. Turn on HTTPS (AutoSSL / Let's Encrypt).

### VPS (Nginx + PHP-FPM)
Use the same steps, with the Nginx `root` set to `/path/room-study/public`.

## Configure the boards

In `mq2_web/mq2_web.ino`, set these once. Every board uses the same firmware.

```cpp
const char* SERVER_URL = "https://your-domain.com/api/v1/ingest";
const char* INGEST_KEY = "<ROOMSTUDY_INGEST_KEY>";
const char* HASH_SALT  = "hci-room-study-2026";   // = ROOMSTUDY_HASH_SALT
```

Flash each board. It gets an automatic ID such as `node-10851f` and appears in the dashboard
after its first push, about 10 minutes after power-on. Set its **room** there before the
study starts. When all boards are installed, set `ROOMSTUDY_AUTO_REGISTER=false`.

Board endpoints on the local network:
- `/` shows a live view
- `/status` shows the buffer, the last push result and the WiFi count
- `/push` pushes immediately, for testing

## API

### Push (boards)
`POST /api/v1/ingest` with header `X-Api-Key: <ingest key>`. See `app/Http/Controllers/Api/IngestController.php` for the JSON format.
A retried push never creates duplicates, because `(device_id, ts_unix)` is unique.

### Read (analysis scripts)
Send the header `Authorization: Bearer <read token>`, or add `?token=`.

| Endpoint | Parameters |
|---|---|
| `GET /api/v1/summary` | – |
| `GET /api/v1/devices` | `format=csv` |
| `GET /api/v1/readings` | `device`, `room`, `from`, `to`, `limit`, `format=csv` |
| `GET /api/v1/wifi-scans` | same |
| `GET /api/v1/annotations` | `room`, `from`, `to`, `format=csv` |
| `GET /api/v1/ingest-log` | `limit` |

`from` and `to` accept unix seconds or a date such as `2026-11-29 14:00`. The default range is the last 24 hours.

```python
import pandas as pd, requests
r = requests.get("https://your-domain.com/api/v1/readings",
                 params={"room": "Lab 304", "from": "2026-12-01", "to": "2026-12-08", "limit": 100000},
                 headers={"Authorization": "Bearer <read token>"})
df = pd.DataFrame(r.json()["rows"])
```

## Study notes / limitations
- The WiFi device count is an occupancy **proxy**. Phones in deep sleep can miss a scan, and
  routers with client isolation can hide devices. Validate it against the ground-truth notes.
- Timestamps come from NTP. If a board has no clock yet, the time is derived from uptime;
  the `time_source` column records which method was used.
- MQ sensors drift and need a 24–48 h burn-in. Use `mq2_base` and `mq135_base` (the clean-air
  baseline at boot) to normalise the readings.
