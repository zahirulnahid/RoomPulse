/*
  RoomPulse Sensor Node (NodeMCU ESP8266) — Pure Plug & Play

  Hardware (full pinout, tables and divider diagram: WIRING.md):
    Mux (HP4067 / 74HC4067): VCC->3V3, GND->GND, EN->GND, SIG->A0, S0->D1, S1->D2, S2->D5, S3->D6
      C1 <- MQ-2   AO (via 10k/20k divider)   MQ-2   VCC->VIN(5V)
      C3 <- MQ-135 AO (via 10k/20k divider)   MQ-135 VCC->VIN(5V)
      C5 <- KY-038 AO                         KY-038 VCC->3V3
    PIR    OUT -> D0   (VCC->VIN 5V, output is 3.3V)
    SW-420 DO  -> D7   (VCC->3V3)

  Setup:
    1. On first boot, join WiFi "MQ2-Setup" (password 12345678).
    2. Choose your WiFi network and enter its password -> Save.
    3. Done! The board connects to https://roompulse.amartable.com, fetches its config
       automatically, records 1-minute summaries, pushes 1 minute after boot and then
       every 10 minutes.
    Short press FLASH = recalibrate gas baselines (in clean air). Hold FLASH 3s = erase WiFi settings.
*/

#include <ESP8266WiFi.h>
#include <ESP8266HTTPClient.h>
#include <WiFiClientSecureBearSSL.h>
#include <WiFiManager.h>
#include <EEPROM.h>
#include <time.h>
#include <bearssl/bearssl_hash.h>
#include <lwip/etharp.h>
#include <lwip/netif.h>

#include "secrets.h"

#define SERIAL_PLOTTER 1   // Set to 1 for Arduino IDE Serial Plotter (Tools -> Serial Plotter @ 115200)

const unsigned long RECORD_INTERVAL_MS = 60UL * 1000;        // 1-minute summary records
const unsigned long PUSH_INTERVAL_MS   = 10UL * 60 * 1000;   // push every 10 minutes
const unsigned long RETRY_INTERVAL_MS  = 2UL * 60 * 1000;    // retry sooner after a failed push
const unsigned long SCAN_INTERVAL_MS   = 5UL * 60 * 1000;    // WiFi device count every 5 minutes
const char* FW_VERSION = "2.4.0";

const char* AP_SSID = "MQ2-Setup";
const char* AP_PASS = "12345678";

struct DynamicConfig {
  uint32_t magic;
  char serverUrl[160];
  char ingestKey[80];
  char hashSalt[64];
  unsigned long recordIntervalMs;
  unsigned long pushIntervalMs;
  unsigned long scanIntervalMs;
};
const uint32_t CFG_MAGIC = 0x52503032;
DynamicConfig cfg;
bool configSynced = false;

void loadConfig() {
  EEPROM.begin(sizeof(DynamicConfig) + 16);
  EEPROM.get(0, cfg);
  if (cfg.magic != CFG_MAGIC) {
    memset(&cfg, 0, sizeof(cfg));
    cfg.magic = CFG_MAGIC;
    strlcpy(cfg.serverUrl, SERVER_URL, sizeof(cfg.serverUrl));
    strlcpy(cfg.ingestKey, INGEST_KEY, sizeof(cfg.ingestKey));
    strlcpy(cfg.hashSalt, HASH_SALT, sizeof(cfg.hashSalt));
    cfg.recordIntervalMs = RECORD_INTERVAL_MS;
    cfg.pushIntervalMs   = PUSH_INTERVAL_MS;
    cfg.scanIntervalMs   = SCAN_INTERVAL_MS;
  }
}

void saveConfig() {
  cfg.magic = CFG_MAGIC;
  EEPROM.put(0, cfg);
  EEPROM.commit();
}

String deviceId;   // "node-" + last 6 hex digits of the chip ID

// ---- Pins ----
const int MUX_S[4] = {D1, D2, D5, D6};
#define MUX_SIG   A0
#define PIR_PIN   D0
#define VIB_PIN   D7
#define RESET_BTN 0      // FLASH button

// Mux channels. Defaults match WIRING.md; the server can override them per board
// (device-config ch_mq2 / ch_mq135 / ch_sound) if a board was wired differently.
int CH_MQ2 = 1, CH_MQ135 = 3, CH_SOUND = 5;

const unsigned long WARMUP_MS = 60000;

// ---- Sensor State ----
int mq2 = 0, mq135 = 0, sound = 0;
int mq2Base = 0, mq135Base = 0;
int mq2Offset = 150, mq135Offset = 150;
bool calibrated = false;
bool motion = false;
volatile unsigned long vibCount = 0;
unsigned long warmupStart = 0, lastRead = 0;

struct Window {
  unsigned long start;
  unsigned long n;
  long mq2Sum, mq135Sum, soundSum;
  int mq2Max, mq135Max, soundMax;
  unsigned long motionEvents;
  unsigned long motionMs;
  unsigned long vibStart;
} win;

void resetWindow() {
  win.start = millis(); win.n = 0;
  win.mq2Sum = win.mq135Sum = win.soundSum = 0;
  win.mq2Max = win.mq135Max = win.soundMax = 0;
  win.motionEvents = 0; win.motionMs = 0;
  win.vibStart = vibCount;
}

void IRAM_ATTR onVibration() { vibCount++; }

void selectChannel(int ch) {
  for (int i = 0; i < 4; i++) digitalWrite(MUX_S[i], (ch >> i) & 1);
  delayMicroseconds(50);
  analogRead(MUX_SIG);
}

int readAvg(int ch) {
  selectChannel(ch);
  long sum = 0;
  for (int i = 0; i < 8; i++) { sum += analogRead(MUX_SIG); delay(1); }
  return sum / 8;
}

int readSound() {
  selectChannel(CH_SOUND);
  int mn = 1023, mx = 0;
  unsigned long t = millis();
  while (millis() - t < 30) {
    int v = analogRead(MUX_SIG);
    if (v < mn) mn = v;
    if (v > mx) mx = v;
  }
  return mx - mn;
}

// Baseline = "clean air" level of THIS board's sensors (each MQ sensor differs, so
// readings are always judged relative to their own baseline).
//  - Set once after warm-up, or immediately with a short press of FLASH.
//  - Then tracked automatically: follows the reading DOWN quickly (~25 s) when the air
//    is cleaner than the baseline (new-sensor burn-in drift), and UP very slowly (~12 h)
//    so sensor aging is followed but real pollution episodes are not absorbed.
float mq2BaseF = 0, mq135BaseF = 0;
const float BASE_DOWN_ALPHA = 0.01f;          // per 250 ms sample
const float BASE_UP_ALPHA   = 1.0f / 172800;  // per 250 ms sample (~12 h)

void calibrate() {
  long s2 = 0, s135 = 0;
  for (int i = 0; i < 10; i++) { s2 += readAvg(CH_MQ2); s135 += readAvg(CH_MQ135); delay(20); }
  mq2BaseF = s2 / 10.0f;
  mq135BaseF = s135 / 10.0f;
  mq2Base = (int)(mq2BaseF + 0.5f);
  mq135Base = (int)(mq135BaseF + 0.5f);
  calibrated = true;
  Serial.printf("[calibrate] Baseline  MQ-2: %d  MQ-135: %d\n", mq2Base, mq135Base);
}

void trackBaseline(float &base, int &baseInt, int v) {
  float a = v < base ? BASE_DOWN_ALPHA : BASE_UP_ALPHA;
  base += (v - base) * a;
  baseInt = (int)(base + 0.5f);
}

// ======================= Research logging: records, WiFi scan, push =======================

uint32_t nowEpoch() { time_t t = time(nullptr); return t > 1600000000 ? (uint32_t)t : 0; }

struct Record {
  uint32_t t, up;
  uint16_t n, mq2Avg, mq2Max, mq135Avg, mq135Max, soundAvg, soundMax;
  uint16_t motionEvents, motionS, vibEvents;
  int16_t wifi;
  int8_t rssi;
};
const int MAX_RECORDS = 180;
Record records[MAX_RECORDS];
int recordCount = 0;
unsigned long droppedRecords = 0;

const int MAX_SEEN = 64;
uint8_t seenMac[MAX_SEEN][6];
int seenCount = 0;
char scanHashes[MAX_SEEN][13];
int scanHashCount = 0, scanTotal = 0;
int wifiDevices = -1;
uint32_t scanT = 0, scanUp = 0;
bool scanPending = false;
struct {
  bool active = false;
  uint32_t base = 0, mask = 0, self = 0, gw = 0;
  int next = 1, hosts = 0;
  unsigned long stepAt = 0, doneAt = 0;
} sc;

unsigned long lastRecordAt = 0, lastScanAt = 0, nextPushAt = 0;

void closeRecord() {
  if (recordCount == MAX_RECORDS) {
    memmove(&records[0], &records[1], sizeof(Record) * (MAX_RECORDS - 1));
    recordCount--; droppedRecords++;
  }
  unsigned long n = win.n ? win.n : 1;
  Record& r = records[recordCount++];
  r.t = nowEpoch(); r.up = millis() / 1000; r.n = win.n;
  r.mq2Avg = win.mq2Sum / (long)n;     r.mq2Max = win.mq2Max;
  r.mq135Avg = win.mq135Sum / (long)n; r.mq135Max = win.mq135Max;
  r.soundAvg = win.soundSum / (long)n; r.soundMax = win.soundMax;
  r.motionEvents = win.motionEvents;   r.motionS = (win.motionMs + 500) / 1000;
  r.vibEvents = vibCount - win.vibStart;
  r.wifi = wifiDevices; r.rssi = WiFi.RSSI();
  Serial.printf("[record] mq2=%u/%u mq135=%u/%u sound=%u/%u motion=%u(%us) vib=%u wifi=%d rssi=%d\n",
    r.mq2Avg, r.mq2Max, r.mq135Avg, r.mq135Max, r.soundAvg, r.soundMax,
    r.motionEvents, r.motionS, r.vibEvents, r.wifi, r.rssi);
  resetWindow();
}

void hashMac(const uint8_t* mac, char* out) {
  char txt[18];
  snprintf(txt, sizeof(txt), "%02x:%02x:%02x:%02x:%02x:%02x", mac[0], mac[1], mac[2], mac[3], mac[4], mac[5]);
  br_sha256_context ctx; uint8_t h[32];
  br_sha256_init(&ctx);
  br_sha256_update(&ctx, cfg.hashSalt, strlen(cfg.hashSalt));
  br_sha256_update(&ctx, txt, strlen(txt));
  br_sha256_out(&ctx, h);
  for (int i = 0; i < 6; i++) sprintf(out + i * 2, "%02x", h[i]);
}

netif* staNetif() {
  for (netif* n = netif_list; n; n = n->next)
    if (netif_is_up(n) && ip4_addr_get_u32(netif_ip4_addr(n)) == sc.self) return n;
  return nullptr;
}

void harvestArp() {
  for (size_t i = 0; i < ARP_TABLE_SIZE; i++) {
    ip4_addr_t* ip; netif* nf; eth_addr* eth;
    if (!etharp_get_entry(i, &ip, &nf, &eth)) continue;
    uint32_t a = ip4_addr_get_u32(ip);
    if (a == sc.gw || a == sc.self || (a & sc.mask) != sc.base) continue;
    bool known = false;
    for (int k = 0; k < seenCount && !known; k++) known = memcmp(seenMac[k], eth->addr, 6) == 0;
    if (!known && seenCount < MAX_SEEN) memcpy(seenMac[seenCount++], eth->addr, 6);
  }
}

void startScan() {
  if (WiFi.status() != WL_CONNECTED) return;
  sc.self = (uint32_t)WiFi.localIP(); sc.mask = (uint32_t)WiFi.subnetMask(); sc.gw = (uint32_t)WiFi.gatewayIP();
  sc.base = sc.self & sc.mask;
  uint32_t size = ntohl(~sc.mask);
  sc.hosts = size > 255 ? 254 : (int)size - 1;
  sc.next = 1; seenCount = 0; sc.active = true; sc.stepAt = 0; sc.doneAt = 0;
}

void stepScan() {
  if (!sc.active || millis() - sc.stepAt < 120) return;
  sc.stepAt = millis();
  netif* nf = staNetif();
  if (!nf) { sc.active = false; return; }
  harvestArp();
  if (sc.next <= sc.hosts) {
    for (int k = 0; k < 3 && sc.next <= sc.hosts; k++, sc.next++) {
      ip4_addr_t ip; ip4_addr_set_u32(&ip, htonl(ntohl(sc.base) + sc.next));
      etharp_request(nf, &ip);
    }
    if (sc.next > sc.hosts) sc.doneAt = millis();
    return;
  }
  if (millis() - sc.doneAt < 1500) return;
  harvestArp();
  scanHashCount = seenCount; scanTotal = seenCount;
  for (int k = 0; k < seenCount; k++) hashMac(seenMac[k], scanHashes[k]);
  wifiDevices = seenCount;
  scanT = nowEpoch(); scanUp = millis() / 1000; scanPending = true;
  sc.active = false;
  Serial.printf("[scan] %d other device(s) on WiFi, time %s\n", wifiDevices, nowEpoch() ? "synced" : "NOT synced");
}

String buildPayload(int count) {
  String j; j.reserve(300 + count * 230 + (scanPending ? scanHashCount * 16 : 0));
  j += "{\"device_id\":\"" + deviceId + "\",\"mac\":\"" + WiFi.macAddress() + "\",\"fw\":\"" + FW_VERSION + "\"";
  j += ",\"rssi\":" + String(WiFi.RSSI()) + ",\"up_now\":" + String(millis() / 1000);
  j += ",\"mq2_base\":" + String(mq2Base) + ",\"mq135_base\":" + String(mq135Base);
  if (scanPending) {
    j += ",\"scan\":{\"t\":" + String(scanT) + ",\"up\":" + String(scanUp) + ",\"total\":" + String(scanTotal) + ",\"hashes\":[";
    for (int k = 0; k < scanHashCount; k++) { if (k) j += ','; j += '"'; j += scanHashes[k]; j += '"'; }
    j += "]}";
  }
  j += ",\"records\":[";
  for (int i = 0; i < count; i++) {
    const Record& r = records[i];
    if (i) j += ',';
    j += "{\"t\":" + String(r.t) + ",\"up\":" + String(r.up) + ",\"n\":" + String(r.n);
    j += ",\"mq2_avg\":" + String(r.mq2Avg) + ",\"mq2_max\":" + String(r.mq2Max);
    j += ",\"mq135_avg\":" + String(r.mq135Avg) + ",\"mq135_max\":" + String(r.mq135Max);
    j += ",\"sound_avg\":" + String(r.soundAvg) + ",\"sound_max\":" + String(r.soundMax);
    j += ",\"motion_events\":" + String(r.motionEvents) + ",\"motion_s\":" + String(r.motionS);
    j += ",\"vib_events\":" + String(r.vibEvents) + ",\"wifi\":" + String(r.wifi) + ",\"rssi\":" + String(r.rssi) + "}";
  }
  j += "]}";
  return j;
}

String jsonStr(const String& body, const char* key) {
  String pat = String("\"") + key + "\":\"";
  int i = body.indexOf(pat);
  if (i < 0) return "";
  i += pat.length();
  int j = body.indexOf('"', i);
  if (j < 0) return "";
  String val = body.substring(i, j);
  val.replace("\\/", "/");
  return val;
}

long jsonInt(const String& body, const char* key, long fallback) {
  String pat = String("\"") + key + "\":";
  int i = body.indexOf(pat);
  if (i < 0) return fallback;
  i += pat.length();
  long v = body.substring(i).toInt();
  return v > 0 ? v : fallback;
}

// Mux channel 0..15 from the config JSON; anything else keeps the current value
int jsonChannel(const String& body, const char* key, int current) {
  String pat = String("\"") + key + "\":";
  int i = body.indexOf(pat);
  if (i < 0) return current;
  i += pat.length();
  char c0 = body.charAt(i);
  if (c0 < '0' || c0 > '9') return current;   // null or missing
  int v = body.substring(i).toInt();
  return (v >= 0 && v <= 15) ? v : current;
}

bool fetchRemoteConfig() {
  if (WiFi.status() != WL_CONNECTED) return false;
  String base = String(cfg.serverUrl);
  int idx = base.indexOf("/api/v1/ingest");
  if (idx > 0) base = base.substring(0, idx);
  String url = base + "/api/v1/device-config?device_id=" + deviceId;

  HTTPClient http;
  std::unique_ptr<BearSSL::WiFiClientSecure> secure;
  WiFiClient plain;
  bool https = url.startsWith("https://");
  bool ok;
  if (https) {
    secure.reset(new BearSSL::WiFiClientSecure);
    secure->setBufferSizes(1024, 1024);
    secure->setInsecure();
    ok = http.begin(*secure, url);
  } else {
    ok = http.begin(plain, url);
  }
  if (!ok) { Serial.println("[config] http.begin failed"); return false; }
  http.setTimeout(10000);
  http.addHeader("Accept", "application/json");
  int code = http.GET();
  String body = code > 0 ? http.getString() : http.errorToString(code);
  http.end();

  if (code != 200) {
    Serial.printf("[config] GET %s -> HTTP %d %s (heap %u)\n", url.c_str(), code, body.substring(0, 120).c_str(), ESP.getFreeHeap());
    return false;
  }

  String inUrl  = jsonStr(body, "ingest_url");
  String inKey  = jsonStr(body, "ingest_key");
  String inSalt = jsonStr(body, "hash_salt");
  if (inUrl.length())  strlcpy(cfg.serverUrl, inUrl.c_str(), sizeof(cfg.serverUrl));
  if (inKey.length())  strlcpy(cfg.ingestKey, inKey.c_str(), sizeof(cfg.ingestKey));
  if (inSalt.length()) strlcpy(cfg.hashSalt, inSalt.c_str(), sizeof(cfg.hashSalt));
  cfg.recordIntervalMs = (unsigned long)jsonInt(body, "record_interval_s", 60) * 1000UL;
  cfg.pushIntervalMs   = (unsigned long)jsonInt(body, "push_interval_s", 600) * 1000UL;
  cfg.scanIntervalMs   = (unsigned long)jsonInt(body, "scan_interval_s", 300) * 1000UL;
  int m2 = jsonChannel(body, "ch_mq2", CH_MQ2), m135 = jsonChannel(body, "ch_mq135", CH_MQ135), snd = jsonChannel(body, "ch_sound", CH_SOUND);
  if (m2 != CH_MQ2 || m135 != CH_MQ135 || snd != CH_SOUND) {
    CH_MQ2 = m2; CH_MQ135 = m135; CH_SOUND = snd;
    if (calibrated) calibrate();   // baselines belong to the old channels
  }
  Serial.printf("[config] Channels  MQ-2=C%d  MQ-135=C%d  Sound=C%d\n", CH_MQ2, CH_MQ135, CH_SOUND);
  saveConfig();
  configSynced = true;
  Serial.printf("[config] Synced from %s (push every %lus)\n", cfg.serverUrl, cfg.pushIntervalMs / 1000);
  return true;
}

bool pushAll() {
  if (WiFi.status() != WL_CONNECTED) { Serial.println("[push] WiFi not connected"); return false; }
  if (!configSynced) fetchRemoteConfig();

  bool https = strncmp(cfg.serverUrl, "https://", 8) == 0;
  while (recordCount > 0 || scanPending) {
    int count = recordCount < 30 ? recordCount : 30;
    String body = buildPayload(count);

    HTTPClient http;
    std::unique_ptr<BearSSL::WiFiClientSecure> secure;
    WiFiClient plain;
    bool ok;
    if (https) {
      secure.reset(new BearSSL::WiFiClientSecure);
      secure->setBufferSizes(1024, 1024);
      secure->setInsecure();
      ok = http.begin(*secure, cfg.serverUrl);
    } else {
      ok = http.begin(plain, cfg.serverUrl);
    }
    if (!ok) { Serial.println("[push] bad SERVER_URL"); return false; }
    http.setTimeout(15000);
    http.addHeader("Content-Type", "application/json");
    http.addHeader("Accept", "application/json");
    http.addHeader("X-Api-Key", cfg.ingestKey);
    int code = http.POST(body);
    String resp = code > 0 ? http.getString() : http.errorToString(code);
    http.end();

    Serial.printf("[push] %d record(s) -> HTTP %d %s\n", count, code, resp.substring(0, 120).c_str());
    if (code != 200) return false;

    memmove(&records[0], &records[count], sizeof(Record) * (recordCount - count));
    recordCount -= count;
    scanPending = false;
    yield();
  }
  return true;
}

void checkResetButton() {
  static unsigned long pressedAt = 0;
  if (digitalRead(RESET_BTN) == LOW) {
    if (!pressedAt) pressedAt = millis();
    if (millis() - pressedAt > 3000) {
      Serial.println("Erasing WiFi settings...");
      WiFiManager wm;
      wm.resetSettings();
      delay(500);
      ESP.restart();
    }
  } else {
    // Short press (0.05–1.5 s) = recalibrate baseline now (do it in clean air)
    if (pressedAt && millis() - pressedAt > 50 && millis() - pressedAt < 1500) {
      Serial.println("[calibrate] FLASH pressed -> recalibrating in clean air");
      calibrate();
    }
    pressedAt = 0;
  }
}

void setup() {
  Serial.begin(115200);
  char idbuf[16];
  snprintf(idbuf, sizeof(idbuf), "node-%06x", ESP.getChipId());
  deviceId = idbuf;
  Serial.printf("\n=== RoomPulse Node === device %s, fw %s\n", deviceId.c_str(), FW_VERSION);

  for (int i = 0; i < 4; i++) pinMode(MUX_S[i], OUTPUT);
  pinMode(PIR_PIN, INPUT);
  pinMode(VIB_PIN, INPUT);
  pinMode(RESET_BTN, INPUT_PULLUP);
  pinMode(LED_BUILTIN, OUTPUT);
  digitalWrite(LED_BUILTIN, HIGH);
  attachInterrupt(digitalPinToInterrupt(VIB_PIN), onVibration, RISING);

  loadConfig();

  WiFi.mode(WIFI_STA);
  WiFi.hostname(deviceId.c_str());
  WiFi.setPhyMode(WIFI_PHY_MODE_11G);
  WiFiManager wm;
  wm.setConfigPortalTimeout(300);

  Serial.printf("Connecting... if no saved WiFi, join '%s' (pass %s)\n", AP_SSID, AP_PASS);
  if (!wm.autoConnect(AP_SSID, AP_PASS)) { Serial.println("Setup timed out, restarting"); ESP.restart(); }

  WiFi.setSleepMode(WIFI_NONE_SLEEP);
  WiFi.setAutoReconnect(true);
  Serial.printf("Connected to %s (%s)\n", WiFi.SSID().c_str(), WiFi.localIP().toString().c_str());

  configTime(0, 0, "pool.ntp.org", "time.google.com");
  fetchRemoteConfig();

  warmupStart = millis();
  resetWindow();
  lastRecordAt = millis();
  lastScanAt = millis() - cfg.scanIntervalMs + 30000;      // first WiFi scan 30s after boot
  nextPushAt = millis() + cfg.recordIntervalMs + 5000;     // first push ~1m after boot, then every 10m
}

void loop() {
  checkResetButton();

  static unsigned long lastLoop = millis();
  unsigned long now = millis();
  bool wasMotion = motion;
  motion = digitalRead(PIR_PIN) == HIGH;
  if (motion) win.motionMs += now - lastLoop;
  if (motion && !wasMotion) win.motionEvents++;
  lastLoop = now;

  if (millis() - lastRead >= 250) {
    lastRead = millis();
    mq2   = readAvg(CH_MQ2);
    mq135 = readAvg(CH_MQ135);
    sound = readSound();

    win.n++;
    win.mq2Sum += mq2;     if (mq2 > win.mq2Max) win.mq2Max = mq2;
    win.mq135Sum += mq135; if (mq135 > win.mq135Max) win.mq135Max = mq135;
    win.soundSum += sound; if (sound > win.soundMax) win.soundMax = sound;

    if (!calibrated && millis() - warmupStart >= WARMUP_MS) calibrate();

    bool alert = calibrated && (mq2 > mq2Base + mq2Offset || mq135 > mq135Base + mq135Offset);
    digitalWrite(LED_BUILTIN, alert ? LOW : HIGH);

    if (calibrated && !alert) {
      trackBaseline(mq2BaseF, mq2Base, mq2);
      trackBaseline(mq135BaseF, mq135Base, mq135);
    }
  }

  if (millis() - lastRecordAt >= cfg.recordIntervalMs) { lastRecordAt += cfg.recordIntervalMs; closeRecord(); }

  if (!sc.active && millis() - lastScanAt >= cfg.scanIntervalMs) { lastScanAt = millis(); startScan(); }
  stepScan();

  if (!sc.active && (long)(millis() - nextPushAt) >= 0) {
    Serial.printf("[push] Starting push (%d record(s), heap %u)...\n", recordCount, ESP.getFreeHeap());
    bool ok = pushAll();
    nextPushAt = millis() + (ok ? cfg.pushIntervalMs : RETRY_INTERVAL_MS);
  }

#if SERIAL_PLOTTER
  static unsigned long lastPlot = 0;
  if (millis() - lastPlot >= 500) {
    lastPlot = millis();
    Serial.printf("MQ2:%d,MQ135:%d,Sound:%d,Motion:%d,Vib:%lu\n",
      mq2, mq135, sound, motion ? 100 : 0, (vibCount - win.vibStart) * 20);
  }
#else
  static unsigned long lastSensorLog = 0;
  if (millis() - lastSensorLog >= 2000) {
    lastSensorLog = millis();
    Serial.printf("[sensors] mq2=%d mq135=%d sound=%d motion=%d(ev=%lu) vib=%lu wifi=%d\n",
      mq2, mq135, sound, motion ? 1 : 0, win.motionEvents, vibCount - win.vibStart, wifiDevices);
  }

  static unsigned long lastLog = 0;
  if (millis() - lastLog >= 15000) {
    lastLog = millis();
    Serial.printf("[alive] wifi=%d ip=%s synced=%d recs=%d push_in=%lds\n",
      WiFi.status(), WiFi.localIP().toString().c_str(), configSynced ? 1 : 0, recordCount,
      (long)(nextPushAt - millis()) / 1000);
  }
#endif
}
