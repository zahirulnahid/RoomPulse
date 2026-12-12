# RoomPulse Sensor Node — Wiring & Pinout

Board: **NodeMCU 1.0 (ESP-12E, ESP8266)** · Firmware: [mq2_web.ino](mq2_web.ino) (pins defined at the `// ---- Pins ----` block)

<img src="../docs/hardware/sensor-node-prototype.jpg" width="360" alt="Assembled sensor node">

*The assembled prototype: NodeMCU (left), HP4067 mux (centre), gas sensor, KY-038, SW-420 and PIR.*

## 1. Block diagram

```
                        +-------------------------------+
                        |      NodeMCU ESP8266          |
   MQ-2  AO --[div]--+  |                               |
   MQ-135 AO --[div]-+  |  3V3 ----+---- Mux VCC        |
   KY-038 AO --------+  |  GND ----+---- Mux GND, EN    |
                     |  |                               |
            +--------v--+--+                            |
            |  HP4067 Mux  | SIG ------------> A0       |
            |  C1 C3 C5    | S0  <------------ D1       |
            +--------------+ S1  <------------ D2       |
                             S2  <------------ D5       |
                             S3  <------------ D6       |
                                                        |
   PIR    OUT ---------------------------------> D0     |
   SW-420 DO  ---------------------------------> D7     |
                        +-------------------------------+
   All GNDs are common.  VIN = 5 V from USB.
```

## 2. NodeMCU pin map (used pins)

| NodeMCU pin | GPIO   | Connected to        | Direction | Notes |
|-------------|--------|---------------------|-----------|-------|
| **A0**      | ADC0   | Mux **SIG**         | Analog in | NodeMCU A0 accepts 0–3.3 V (on-board divider). Reads 0–1023. |
| **D1**      | GPIO5  | Mux **S0**          | Out       | Channel bit 0 |
| **D2**      | GPIO4  | Mux **S1**          | Out       | Channel bit 1 |
| **D5**      | GPIO14 | Mux **S2**          | Out       | Channel bit 2 |
| **D6**      | GPIO12 | Mux **S3**          | Out       | Channel bit 3 |
| **D0**      | GPIO16 | PIR **OUT**         | Digital in| HIGH = motion. GPIO16 has no interrupt, so it is polled. |
| **D7**      | GPIO13 | SW-420 **DO**       | Digital in| Interrupt on RISING edge, counts vibrations. |
| D3 (FLASH)  | GPIO0  | On-board FLASH button | In      | Hold 3 s after boot = erase WiFi settings. |
| D4          | GPIO2  | On-board LED        | Out       | Active LOW. |
| **3V3**     | —      | Mux VCC, KY-038 VCC, SW-420 VCC | Power | |
| **VIN**     | —      | MQ-2 VCC, MQ-135 VCC, PIR VCC | Power 5 V | Only 5 V when powered over USB. |
| **GND**     | —      | Every module GND + Mux EN | Ground | |

### Free pins (for future sensors)

| Pin | GPIO | Safe to use? |
|-----|------|--------------|
| D8  | GPIO15 | Yes as output/input, but **must be LOW at boot** (has pull-down). Don't connect a sensor that pulls it HIGH. |
| D3  | GPIO0  | Shared with FLASH button; **must be HIGH at boot**. Avoid. |
| D4  | GPIO2  | Built-in LED; **must be HIGH at boot**. Avoid for inputs. |
| RX/TX | GPIO3/1 | Used by USB serial. Avoid. |
| Mux C0, C2, C4, C6–C15 | — | **13 free analog channels** — best place for new analog sensors. |

## 3. HP4067 / 74HC4067 multiplexer

| Mux pin | Connect to | Notes |
|---------|------------|-------|
| VCC     | NodeMCU **3V3** | Run at 3.3 V so SIG never exceeds the ADC limit. |
| GND     | GND        | |
| EN      | GND        | Active LOW — tied to GND = always enabled. |
| SIG     | **A0**     | Common analog output. |
| S0      | **D1**     | |
| S1      | **D2**     | |
| S2      | **D5**     | |
| S3      | **D6**     | |
| C0–C15  | Sensor analog outputs | See table below. |

### Channel assignment

| Channel | Sensor | Firmware constant | S3 S2 S1 S0 |
|---------|--------|-------------------|-------------|
| C0  | — free — | | 0 0 0 0 |
| **C1**  | **MQ-2** AO (via divider) | `CH_MQ2 = 1` | 0 0 0 1 |
| C2  | — free — | | 0 0 1 0 |
| **C3**  | **MQ-135** AO (via divider) | `CH_MQ135 = 3` | 0 0 1 1 |
| C4  | — free — | | 0 1 0 0 |
| **C5**  | **KY-038** AO | `CH_SOUND = 5` | 0 1 0 1 |
| C6–C15 | — free — | | 0110 … 1111 |

Channel select: `digitalWrite(MUX_S[i], (ch >> i) & 1)` — S0 is the lowest bit. Tie unused channels to GND if readings look noisy.

## 4. Sensor modules

| Sensor | Module pin | Connect to | Power | Notes |
|--------|-----------|------------|-------|-------|
| **MQ-2** (smoke / LPG / gas) | VCC | VIN (5 V) | 5 V heater (~150 mA) | Needs 5 V for the heater. |
| | GND | GND | | |
| | AO | Divider → Mux **C1** | | AO can reach 5 V — **must** go through the divider. |
| | DO | not connected | | |
| **MQ-135** (air quality / CO₂ proxy) | VCC | VIN (5 V) | 5 V heater (~150 mA) | |
| | GND | GND | | |
| | AO | Divider → Mux **C3** | | Same divider as MQ-2. |
| | DO | not connected | | |
| **KY-038** (sound) | + / VCC | 3V3 | 3.3 V | Powered from 3.3 V, so AO is already safe. |
| | G / GND | GND | | |
| | A0 | Mux **C5** | | Firmware takes peak-to-peak over 30 ms. |
| | D0 | not connected | | |
| **PIR** (HC-SR501, motion) | VCC | VIN (5 V) | 5 V | Output is 3.3 V — safe for D0. |
| | OUT | **D0** | | |
| | GND | GND | | |
| **SW-420** (vibration) | VCC | 3V3 | 3.3 V | |
| | DO | **D7** | | |
| | GND | GND | | |

### Voltage divider (MQ-2 and MQ-135, one each)

```
  MQ AO ──[ 10 kΩ ]──┬──► Mux C1 (or C3)
                     │
                  [ 20 kΩ ]
                     │
                    GND
```

5 V × 20k / (10k + 20k) = **3.33 V max** → safe for the mux running at 3.3 V.

## 5. Power budget

| Load | Current (approx.) |
|------|-------------------|
| ESP8266 (WiFi active) | 80–170 mA |
| MQ-2 heater | ~150 mA |
| MQ-135 heater | ~150 mA |
| PIR, KY-038, SW-420, mux | < 20 mA |
| **Total** | **~350–500 mA** |

Use a good USB cable and a ≥ 1 A USB adapter. A weak laptop port can cause brown-out resets (seen as `rst cause` in serial).

## 6. Quick checks

- MQ sensors need **~1 min warm-up** (`WARMUP_MS`) after power-on; the first 24–48 h after a brand-new sensor is first powered, readings drift.
- Serial monitor @ **115200** prints `[sensors]` every 2 s — check that MQ-2 / MQ-135 / sound change when you breathe on / clap near them.
- PIR has two potentiometers (sensitivity, hold time) and a jumper; set the jumper to **H (repeat trigger)**.
- SW-420 has a sensitivity potentiometer; its on-board LED lights on vibration.
