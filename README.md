<div align="center">

<img src="room-study/public/icons/logo.svg" width="96" alt="RoomPulse logo">

# RoomPulse

**Explainable, privacy-first room sensing: low-cost IoT sensors + an interface people can trust.**

Air quality · noise · occupancy · gas safety, without cameras or microphones recording anything.

[![Test & deploy](https://github.com/zahirulnahid/RoomPulse/actions/workflows/deploy.yml/badge.svg)](https://github.com/zahirulnahid/RoomPulse/actions/workflows/deploy.yml)
![Laravel](https://img.shields.io/badge/Laravel-12-FF2D20?logo=laravel&logoColor=white)
![PHP](https://img.shields.io/badge/PHP-8.2-777BB4?logo=php&logoColor=white)
![ESP8266](https://img.shields.io/badge/ESP8266-NodeMCU-E7352C?logo=espressif&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-installable-5A0FC8?logo=pwa&logoColor=white)
![Languages](https://img.shields.io/badge/UI-English%20%7C%20বাংলা-0ea5e9)

[**Live demo**](https://roompulse.amartable.com) · [Mobile app](https://roompulse.amartable.com/mobile) · [Wiring guide](mq2_web/WIRING.md) · [Server docs](room-study/README.md)

</div>

<p align="center">
  <img src="docs/screenshots/mobile-home.png" width="200" alt="Home">&nbsp;
  <img src="docs/screenshots/mobile-room.png" width="200" alt="Room detail">&nbsp;
  <img src="docs/screenshots/mobile-insights.png" width="200" alt="Insights">&nbsp;
  <img src="docs/screenshots/mobile-trends.png" width="200" alt="Trends">
</p>

---

## Why RoomPulse?

Smart-room systems usually either show raw numbers nobody understands, or give black-box advice nobody trusts.
RoomPulse is an **HCI research platform** that studies the space in between: how much explanation a
person needs before they trust, and act on, what a room sensor tells them.

| | |
|---|---|
| 🏠 **Room-level awareness** | Occupancy (motion + sound + WiFi presence fusion), air quality, noise, gas safety and a 0–100 comfort score |
| 💡 **Explainable insights** | Every suggestion ("open a window", "gas detected") comes with its evidence, the room's own baseline and a confidence value |
| 🔒 **Privacy by design** | No camera, no audio recording, WiFi MAC addresses salted and hashed on the device before upload |
| 🧪 **Built-in user study** | Four interface tiers, counterbalanced order, SUS / trust / understanding questionnaires and interaction logging |
| 📱 **Installable app** | Smart-home style PWA with offline support, light/dark themes and English/Bangla |
| 💸 **Low cost** | About US$15 of parts per room, on a NodeMCU and an analog multiplexer |

## How it works

```mermaid
flowchart LR
  subgraph Room["🏠 Each room (≈ US$15)"]
    S1[MQ-2 gas] --> MUX[HP4067<br/>16-ch mux]
    S2[MQ-135 air] --> MUX
    S3[KY-038 sound] --> MUX
    MUX --> ESP[NodeMCU<br/>ESP8266]
    P[PIR motion] --> ESP
    V[SW-420 vibration] --> ESP
    W((WiFi ARP scan<br/>hashed MACs)) --> ESP
  end
  ESP -- "1-min records,<br/>HTTPS batch every 10 min" --> API[Laravel ingest API]
  API --> DB[(MySQL)]
  DB --> ENG[RoomInsights engine<br/>baselines · fusion · anomalies]
  ENG --> DASH[Research dashboard]
  ENG --> PWA[Mobile PWA]
  DASH --> STUDY[HCI study data<br/>SUS · trust · logs]
```

- **Firmware**: records one summary per minute (avg/peak gas, sound, motion seconds, vibration, WiFi device count), buffers them in RAM and pushes them in batches. Gas baselines self-calibrate, mux channels are configurable per board from the server, and a captive portal handles WiFi setup.
- **Insights engine**: compares each room against *its own* history (7-day baselines, same-hour z-scores), fuses the occupancy signals with weights, and turns it all into graded recommendations with evidence.
- **Interfaces**: a research dashboard (signals, logs, study tools, exports) and a mobile app for everyday use.

## The hardware

<table>
<tr>
<td width="42%"><img src="docs/hardware/sensor-node-prototype.jpg" alt="RoomPulse sensor node prototype"></td>
<td>

**Sensor node prototype**: everything fits in a small enclosure that sits on a shelf or desk.

| In the photo | Part | Role |
|---|---|---|
| Black board, left | NodeMCU ESP8266 on an expansion base | Brain + WiFi |
| Blue board, centre | HP4067 16-channel analog mux | Gives the single ADC pin 16 inputs |
| Silver mesh can | MQ gas sensor | Gas / air quality |
| Red board, top | KY-038 microphone module | Loudness level only, nothing recorded |
| Small blue board | SW-420 | Vibration (doors, footsteps) |
| White dome, bottom | HC-SR501 PIR | Motion |

Total cost is about **US$15**. Pin-by-pin wiring is in **[WIRING.md](mq2_web/WIRING.md)**.

</td>
</tr>
</table>

## Screenshots

<table>
<tr>
<td width="62%"><img src="docs/screenshots/desktop-signals.png" alt="Signals dashboard"><br><sub><b>Research dashboard</b>: live signals, room status in plain words, CSV / PDF export</sub></td>
<td><img src="docs/screenshots/mobile-home-light.png" alt="Mobile light theme"><br><sub><b>Mobile app</b>, light theme</sub></td>
</tr>
<tr>
<td><img src="docs/screenshots/desktop-insights.png" alt="Explainable insights"><br><sub><b>Interface tiers</b>: the same room shown as raw data, a summary, advice, or advice with its explanation</sub></td>
<td><img src="docs/screenshots/login.png" alt="Sign in"><br><sub>Sign-in</sub></td>
</tr>
</table>

## HCI study design

| | |
|---|---|
| **Independent variable** | Interface tier: 1 Raw data · 2 Summary · 3 Recommendation · 4 Recommendation + explanation |
| **Design** | Within-subjects, tier order counterbalanced with a balanced Latin square |
| **Measures** | SUS (usability), trust in automation (adapted from Jian et al.), understanding, decision accuracy and latency, explanation opens, insight feedback (correct / wrong / normal here) |
| **Human in the loop** | Repeated "normal here" feedback teaches a room's baseline and softens future alerts |
| **Exports** | One-click ZIP of every table as tidy CSV, ready for R, SPSS or pandas |

## Repository layout

```
├── mq2_web/        ESP8266 firmware (sensors, buffering, HTTPS push, self-calibration)
│   └── WIRING.md   Full pinout: NodeMCU pins, mux channels, dividers, power budget
├── mux_scan/       Diagnostic sketch: prints all 16 mux channels + digital pins
├── mq2_test/       Minimal single-sensor test sketch
├── room-study/     Laravel 12 server: ingest API, insights engine, dashboard, PWA
├── paper/          Manuscript draft and literature review
├── data/           Example CSV exports
├── docs/           Screenshots
└── .github/        CI: tests, then FTP deploy to cPanel
```

## Quick start

### 1. Build a sensor node
Wire it as described in **[WIRING.md](mq2_web/WIRING.md)**. Parts: NodeMCU v1.0, HP4067 mux, MQ-2, MQ-135, KY-038, HC-SR501 PIR, SW-420, and two 10k/20k dividers.

### 2. Flash the firmware
```bash
cp mq2_web/secrets.example.h mq2_web/secrets.h   # set SERVER_URL, INGEST_KEY, HASH_SALT
arduino-cli compile --upload -p COM11 --fqbn esp8266:esp8266:nodemcuv2 mq2_web
```
On first boot, join the WiFi **`MQ2-Setup`** (password `12345678`) and pick the room's network. The board registers itself and starts uploading.

| Button | Action |
|---|---|
| FLASH, short press | Recalibrate the gas baselines (do it in clean air) |
| FLASH, hold 3 s | Forget the saved WiFi |

### 3. Run the server
```bash
cd room-study
composer install && cp .env.example .env && php artisan key:generate
php artisan migrate
php artisan roomstudy:keys                      # prints INGEST_KEY / READ_TOKEN / salt
php artisan roomstudy:user you@example.com      # create a login
php artisan serve
```
Open `http://localhost:8000`. The mobile app is at `/mobile`.

## API at a glance

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| `GET` | `/api/v1/device-config?device_id=` | none | Board fetches its keys, intervals and mux channels |
| `POST` | `/api/v1/ingest` | `X-Api-Key` | Batch of 1-minute records plus a WiFi scan |
| `GET` | `/api/v1/readings` · `wifi-scans` · `insights` · `summary` | `Bearer` read token | Data for analysis scripts (`?format=csv`) |
| `GET` | `/data/export-all` | login | ZIP of every table, all devices, all time |

More detail is in **[room-study/README.md](room-study/README.md)**.

## Deployment

Every push to `main` that touches `room-study/` runs the test suite on GitHub Actions. If it passes, the changed files are uploaded to cPanel over FTP and `/api/deploy` runs the migrations and refreshes the caches.
`vendor/` is not uploaded, so run `composer install --no-dev` on the server when dependencies change.
The required secrets and the one-time server setup are documented in [room-study/README.md](room-study/README.md).

## Privacy & ethics

- No images, no audio: the sound sensor reports only a loudness level per minute.
- Phones are counted, never identified. MACs are hashed with a salt **on the device**, and only 12 hex characters are kept.
- Each study participant consents and is known only by a code (P01, P02 …).

## Roadmap

- [ ] Temperature and humidity (DHT22 / SHT31) on free mux channels
- [ ] Push notifications for gas alerts from the PWA
- [ ] Per-room calibration wizard in the app
- [ ] Field deployment across multiple households, with the full study

---

<div align="center">
<sub>Built as an HCI / UI-UX research project · hardware, firmware, server and study tooling in one repository</sub>
</div>
