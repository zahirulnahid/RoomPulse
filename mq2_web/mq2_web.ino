/*
  Multi-Sensor Web Dashboard (NodeMCU ESP8266)

  Mux (HP4067 / 74HC4067): VCC->3V3, GND->GND, EN->GND, SIG->A0, S0->D1, S1->D2, S2->D5, S3->D6
    C1 <- MQ-2   AO (via 10k/20k divider)   MQ-2   VCC->VIN(5V)
    C3 <- MQ-135 AO (via 10k/20k divider)   MQ-135 VCC->VIN(5V)
    C5 <- KY-038 AO                         KY-038 VCC->3V3
  PIR    OUT -> D0   (VCC->VIN 5V, output is 3.3V)
  SW-420 DO  -> D7   (VCC->3V3)

  WiFi setup (first time only):
    1. Join WiFi "MQ2-Setup" (password 12345678) with your phone.
    2. Setup page opens (or http://192.168.4.1) -> choose home WiFi -> Save.
  Then open: http://mq2.local  (or the IP shown in Serial Monitor)
  Hold FLASH button 3s to erase WiFi settings.

  Research logging (Laravel server):
    - Every minute a summary record is stored in memory (up to 3 h if the server is unreachable).
    - Every 5 minutes the board counts other devices on the WiFi (MACs are hashed, never sent raw).
    - Every 10 minutes all records are pushed to SERVER_URL (POST JSON, header X-Api-Key).
    - Device ID is automatic from the chip ("node-xxxxxx"); set the room on the website.
    - Same firmware for every board: only SERVER_URL / INGEST_KEY need to be set once.
*/

#include <ESP8266WiFi.h>
#include <ESP8266WebServer.h>
#include <ESP8266mDNS.h>
#include <ESP8266HTTPClient.h>
#include <WiFiClientSecureBearSSL.h>
#include <WiFiManager.h>
#include <EEPROM.h>
#include <time.h>
#include <bearssl/bearssl_hash.h>
#include <lwip/etharp.h>
#include <lwip/netif.h>

// ===================== Research server settings (same for all boards) =====================
// Defaults come from secrets.h, and can be changed dynamically via WiFiManager or the web UI (saved in EEPROM).
#include "secrets.h"
const unsigned long RECORD_INTERVAL_MS = 60UL * 1000;        // one summary record per minute
const unsigned long PUSH_INTERVAL_MS   = 10UL * 60 * 1000;   // push every 10 minutes
const unsigned long RETRY_INTERVAL_MS  = 2UL * 60 * 1000;    // retry sooner after a failed push
const unsigned long SCAN_INTERVAL_MS   = 5UL * 60 * 1000;    // WiFi device count every 5 minutes
const char* FW_VERSION = "2.1.0";
// ==========================================================================================

struct DynamicConfig {
  uint32_t magic;
  char serverUrl[160];
  char ingestKey[80];
  char hashSalt[64];
  unsigned long recordIntervalMs;
  unsigned long pushIntervalMs;
  unsigned long scanIntervalMs;
};
const uint32_t CFG_MAGIC = 0x52503032; // "RP02"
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
    cfg.pushIntervalMs = PUSH_INTERVAL_MS;
    cfg.scanIntervalMs = SCAN_INTERVAL_MS;
  }
}

void saveConfig() {
  cfg.magic = CFG_MAGIC;
  EEPROM.put(0, cfg);
  EEPROM.commit();
}

// Announce our IP/MAC on the network so the PC/router can always find us
// (fixes ESP8266 becoming unreachable: "Destination host unreachable")
void announceArp() {
  for (netif* n = netif_list; n; n = n->next) {
    if (netif_is_up(n) && n->hwaddr_len == 6 && !ip4_addr_isany_val(*netif_ip4_addr(n))) etharp_gratuitous(n);
  }
}

const char* AP_SSID  = "MQ2-Setup";
const char* AP_PASS  = "12345678";
const char* HOSTNAME = "mq2";

String deviceId;   // "node-" + last 6 hex digits of the chip ID, set in setup()

// ---- Pins ----
const int MUX_S[4] = {D1, D2, D5, D6};
#define MUX_SIG   A0
#define PIR_PIN   D0
#define VIB_PIN   D7
#define RESET_BTN 0      // FLASH button

#define CH_MQ2    1
#define CH_MQ135  3
#define CH_SOUND  5

const unsigned long WARMUP_MS = 60000;

ESP8266WebServer server(80);

// ---- State ----
int mq2 = 0, mq135 = 0, sound = 0;
int mq2Base = 0, mq135Base = 0;
int mq2Offset = 150, mq135Offset = 150, soundThreshold = 200;
bool calibrated = false;
bool motion = false;
unsigned long lastMotion = 0, lastVibration = 0;
volatile unsigned long vibCount = 0;
unsigned long warmupStart = 0, lastRead = 0;

// ---- Window aggregates for the current 1-minute record ----
struct Window {
  unsigned long start;
  unsigned long n;
  long mq2Sum, mq135Sum, soundSum;
  int mq2Max, mq135Max, soundMax;
  unsigned long motionEvents;   // PIR rising edges
  unsigned long motionMs;       // time PIR was HIGH
  unsigned long vibStart;       // vibCount at window start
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
  analogRead(MUX_SIG);  // discard first read after switching
}

int readAvg(int ch) {
  selectChannel(ch);
  long sum = 0;
  for (int i = 0; i < 8; i++) { sum += analogRead(MUX_SIG); delay(1); }
  return sum / 8;
}

// Sound level = peak-to-peak amplitude over ~30ms window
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

const char PAGE[] PROGMEM = R"HTML(
<!doctype html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Sensor Dashboard</title>
<style>
:root{--bg:#0f172a;--card:#1e293b;--txt:#e2e8f0;--mut:#94a3b8}
*{box-sizing:border-box}body{margin:0;font-family:system-ui,sans-serif;background:var(--bg);color:var(--txt);padding:14px}
.wrap{max-width:900px;margin:auto}h1{font-size:1.3rem;margin:0 0 4px}.sub{color:var(--mut);font-size:.85rem;margin-bottom:14px}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px;margin-bottom:12px}
.card{background:var(--card);border-radius:14px;padding:16px}
.name{color:var(--mut);font-size:.8rem;text-transform:uppercase;letter-spacing:.05em}
.val{font-size:2rem;font-weight:700;margin:6px 0;font-variant-numeric:tabular-nums}
.st{display:inline-block;padding:4px 10px;border-radius:20px;font-size:.8rem;font-weight:600}
.ok{background:#14532d;color:#bbf7d0}.bad{background:#7f1d1d;color:#fecaca;animation:p 1s infinite}.warm{background:#78350f;color:#fde68a}.idle{background:#334155;color:#cbd5e1}
@keyframes p{50%{opacity:.55}}
.bar{height:6px;background:#334155;border-radius:3px;overflow:hidden;margin-top:10px}.fill{height:100%;width:0;transition:width .4s}
canvas{width:100%;height:220px}.leg{display:flex;gap:14px;font-size:.8rem;color:var(--mut);margin-bottom:6px}
.leg i{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:4px}
.row{display:flex;gap:10px;align-items:center;flex-wrap:wrap;font-size:.9rem}
input{width:70px;padding:7px;border-radius:7px;border:1px solid #475569;background:#0f172a;color:var(--txt)}
button{background:#38bdf8;color:#0f172a;border:0;border-radius:8px;padding:9px 14px;font-weight:600;cursor:pointer}
</style></head><body><div class="wrap">
<h1>Sensor Dashboard</h1><div class="sub" id="sub">Connecting…</div>
<div class="grid">
<div class="card"><div class="name">MQ-2 · Gas/Smoke</div><div class="val" id="mq2">-</div><span class="st idle" id="mq2s">-</span><div class="bar"><div class="fill" id="mq2b" style="background:#f97316"></div></div></div>
<div class="card"><div class="name">MQ-135 · Air Quality</div><div class="val" id="mq135">-</div><span class="st idle" id="mq135s">-</span><div class="bar"><div class="fill" id="mq135b" style="background:#a78bfa"></div></div></div>
<div class="card"><div class="name">KY-038 · Sound</div><div class="val" id="snd">-</div><span class="st idle" id="snds">-</span><div class="bar"><div class="fill" id="sndb" style="background:#38bdf8"></div></div></div>
<div class="card"><div class="name">PIR · Motion</div><div class="val" id="pir">-</div><span class="st idle" id="pirs">-</span></div>
<div class="card"><div class="name">SW-420 · Vibration</div><div class="val" id="vib">-</div><span class="st idle" id="vibs">-</span></div>
</div>
<div class="card" style="margin-bottom:12px"><div class="leg"><span><i style="background:#f97316"></i>MQ-2</span><span><i style="background:#a78bfa"></i>MQ-135</span><span><i style="background:#38bdf8"></i>Sound</span></div><canvas id="c"></canvas></div>
<div class="card row" style="margin-bottom:12px">
MQ-2 offset <input id="o1" type="number"> MQ-135 offset <input id="o2" type="number"> Sound limit <input id="o3" type="number">
<button onclick="save()">Save</button><button onclick="fetch('/calibrate')">Recalibrate gas (clean air)</button></div>
<div class="card">
<div class="name" style="margin-bottom:8px">Live Server &amp; Wi-Fi</div>
<div class="sub" id="net" style="margin-bottom:10px">Loading status…</div>
<div class="row" style="margin-bottom:8px">
Server URL <input id="surl" type="text" style="width:290px">
Ingest Key <input id="skey" type="text" style="width:180px">
Hash Salt <input id="ssalt" type="text" style="width:140px">
</div>
<div class="row">
<button onclick="saveSrv()">Save Server</button>
<button onclick="syncCfg()">Sync from Server</button>
<button onclick="pushNow()">Push Now</button>
<button onclick="resetWifi()" style="background:#f97316">Change Wi-Fi</button>
</div></div>
</div><script>
const $=id=>document.getElementById(id),MAX=120,H={a:[],b:[],c:[]},cv=$('c'),cx=cv.getContext('2d');let init=false,sinit=false;
function ago(s){return s<0?'never':s<60?s+'s ago':Math.floor(s/60)+'m ago'}
function st(id,cls,txt){const e=$(id);e.className='st '+cls;e.textContent=txt}
function draw(){const w=cv.width=cv.clientWidth*devicePixelRatio,h=cv.height=220*devicePixelRatio,y=v=>h-v/1023*h;cx.clearRect(0,0,w,h);
cx.strokeStyle='#334155';[256,512,768].forEach(v=>{cx.beginPath();cx.moveTo(0,y(v));cx.lineTo(w,y(v));cx.stroke()});
[['a','#f97316'],['b','#a78bfa'],['c','#38bdf8']].forEach(([k,col])=>{const d=H[k];if(d.length<2)return;cx.strokeStyle=col;cx.lineWidth=2*devicePixelRatio;cx.beginPath();
d.forEach((v,i)=>{const x=i/(MAX-1)*w;i?cx.lineTo(x,y(v)):cx.moveTo(x,y(v))});cx.stroke()})}
async function poll(){try{const d=await(await fetch('/data')).json();
$('sub').textContent=d.id+' · '+(d.calibrated?'Live · updates every 0.5s':'Gas sensors warming up… '+d.warmup+'s');
$('mq2').textContent=d.mq2;$('mq135').textContent=d.mq135;$('snd').textContent=d.sound;
['mq2b','mq135b','sndb'].forEach((b,i)=>$(b).style.width=[d.mq2,d.mq135,d.sound][i]/1023*100+'%');
if(!d.calibrated){st('mq2s','warm','Warming up');st('mq135s','warm','Warming up')}
else{d.mq2>d.mq2Base+d.mq2Off?st('mq2s','bad','GAS DETECTED'):st('mq2s','ok','Clean · base '+d.mq2Base);
d.mq135>d.mq135Base+d.mq135Off?st('mq135s','bad','POOR AIR'):st('mq135s','ok','Good · base '+d.mq135Base)}
d.sound>d.sndLim?st('snds','bad','LOUD'):st('snds','ok','Quiet');
$('pir').textContent=d.motion?'Motion':'None';d.motion?st('pirs','bad','DETECTED'):st('pirs','idle','Last: '+ago(d.motionAgo));
const vr=d.vibAgo>=0&&d.vibAgo<3;$('vib').textContent=d.vibCount;vr?st('vibs','bad','SHAKING'):st('vibs','idle','Last: '+ago(d.vibAgo));
if(!init){$('o1').value=d.mq2Off;$('o2').value=d.mq135Off;$('o3').value=d.sndLim;init=true}
H.a.push(d.mq2);H.b.push(d.mq135);H.c.push(d.sound);for(const k in H)if(H[k].length>MAX)H[k].shift();draw()}
catch(e){$('sub').textContent='Connection lost…'}}
async function pollStatus(){try{const s=await(await fetch('/status')).json();
$('net').textContent=(s.wifi_ok?'Wi-Fi: '+s.ssid+' ('+s.ip+')':'Wi-Fi: Disconnected')+' · Config: '+(s.config_synced?'Synced':'Local')+' · Buffered: '+s.buffered_records+' · Next push: '+Math.max(0,s.next_push_in_s)+'s · Last: HTTP '+s.last_push_code+' ('+s.last_push_msg+')';
if(!sinit){$('surl').value=s.server;$('skey').value=s.ingest_key;$('ssalt').value=s.hash_salt;sinit=true}}catch(e){}}
function save(){fetch(`/settings?mq2=${$('o1').value}&mq135=${$('o2').value}&sound=${$('o3').value}`)}
async function saveSrv(){const u=encodeURIComponent($('surl').value.trim()),k=encodeURIComponent($('skey').value.trim()),a=encodeURIComponent($('ssalt').value.trim());await fetch(`/server?url=${u}&key=${k}&salt=${a}`);pollStatus()}
async function syncCfg(){$('net').textContent='Syncing config from server…';sinit=false;await fetch('/sync');pollStatus()}
async function pushNow(){$('net').textContent='Pushing to server…';await fetch('/push');pollStatus()}
function resetWifi(){if(confirm('Reset saved Wi-Fi and open MQ2-Setup portal?'))fetch('/wifi-reset')}
setInterval(poll,500);setInterval(pollStatus,5000);poll();pollStatus();onresize=draw;
</script></body></html>
)HTML";

long agoSec(unsigned long t) { return t ? (long)((millis() - t) / 1000) : -1; }

void handleData() {
  long left = calibrated ? 0 : (long)(WARMUP_MS - (millis() - warmupStart)) / 1000;
  if (left < 0) left = 0;
  String j = "{\"id\":\"" + deviceId + "\",";
  j += "\"mq2\":" + String(mq2) + ",\"mq135\":" + String(mq135) + ",\"sound\":" + String(sound);
  j += ",\"mq2Base\":" + String(mq2Base) + ",\"mq135Base\":" + String(mq135Base);
  j += ",\"mq2Off\":" + String(mq2Offset) + ",\"mq135Off\":" + String(mq135Offset) + ",\"sndLim\":" + String(soundThreshold);
  j += ",\"calibrated\":" + String(calibrated ? "true" : "false") + ",\"warmup\":" + String(left);
  j += ",\"motion\":" + String(motion ? "true" : "false") + ",\"motionAgo\":" + String(agoSec(lastMotion));
  j += ",\"vibCount\":" + String(vibCount) + ",\"vibAgo\":" + String(agoSec(lastVibration));
  j += "}";
  server.send(200, "application/json", j);
}

// ======================= Research logging: records, WiFi scan, push =======================

uint32_t nowEpoch() { time_t t = time(nullptr); return t > 1600000000 ? (uint32_t)t : 0; }

// ---- 1-minute records kept in RAM until pushed ----
struct Record {
  uint32_t t, up;
  uint16_t n, mq2Avg, mq2Max, mq135Avg, mq135Max, soundAvg, soundMax;
  uint16_t motionEvents, motionS, vibEvents;
  int16_t wifi;
  int8_t rssi;
};
const int MAX_RECORDS = 180;          // 3 hours of minutes if the server is unreachable
Record records[MAX_RECORDS];
int recordCount = 0;
unsigned long droppedRecords = 0;

// ---- WiFi device count (ARP scan of the router's network) ----
const int MAX_SEEN = 64;
uint8_t seenMac[MAX_SEEN][6];
int seenCount = 0;
char scanHashes[MAX_SEEN][13];
int scanHashCount = 0, scanTotal = 0;
int wifiDevices = -1;                 // latest count, -1 = not scanned yet
uint32_t scanT = 0, scanUp = 0;
bool scanPending = false;             // a finished scan not yet pushed
struct {
  bool active = false;
  uint32_t base = 0, mask = 0, self = 0, gw = 0;
  int next = 1, hosts = 0;
  unsigned long stepAt = 0, doneAt = 0;
} sc;

// ---- Push state ----
unsigned long lastRecordAt = 0, lastScanAt = 0, nextPushAt = 0;
int lastPushCode = 0;
uint32_t lastPushOkEpoch = 0;
String lastPushMsg = "not pushed yet";

void closeRecord() {
  if (recordCount == MAX_RECORDS) {                         // full: drop the oldest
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
  for (int i = 0; i < 6; i++) sprintf(out + i * 2, "%02x", h[i]);   // 12 hex chars, same as the server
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
  uint32_t size = ntohl(~sc.mask);                         // hosts in subnet + 1
  sc.hosts = size > 255 ? 254 : (int)size - 1;
  sc.next = 1; seenCount = 0; sc.active = true; sc.stepAt = 0; sc.doneAt = 0;
}

// Non-blocking: sends 3 ARP requests every 120 ms (~10 s for a /24), then counts replies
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
  if (millis() - sc.doneAt < 1500) return;                  // wait for late replies
  harvestArp();
  scanHashCount = seenCount; scanTotal = seenCount;
  for (int k = 0; k < seenCount; k++) hashMac(seenMac[k], scanHashes[k]);
  wifiDevices = seenCount;
  scanT = nowEpoch(); scanUp = millis() / 1000; scanPending = true;
  sc.active = false;
  Serial.printf("[scan] %d other device(s) on WiFi, time %s, heap %u\n", wifiDevices, nowEpoch() ? "synced" : "NOT synced", ESP.getFreeHeap());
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

// Minimal JSON value extractor for flat server config responses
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
    secure->setInsecure();
    ok = http.begin(*secure, url);
  } else {
    ok = http.begin(plain, url);
  }
  if (!ok) return false;
  http.setTimeout(10000);
  http.addHeader("Accept", "application/json");
  int code = http.GET();
  String body = code > 0 ? http.getString() : http.errorToString(code);
  http.end();

  if (code != 200) {
    Serial.printf("[config] HTTP %d %s\n", code, body.substring(0, 120).c_str());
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
  saveConfig();
  configSynced = true;
  Serial.printf("[config] Synced from server: %s (push every %lus)\n", cfg.serverUrl, cfg.pushIntervalMs / 1000);
  return true;
}

// Sends everything in the buffer, 30 records per request. Returns true if the buffer is empty.
bool pushAll() {
  if (WiFi.status() != WL_CONNECTED) { lastPushMsg = "WiFi not connected"; return false; }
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
      secure->setInsecure();            // no certificate check (keeps firmware simple; data is not secret)
      ok = http.begin(*secure, cfg.serverUrl);
    } else {
      ok = http.begin(plain, cfg.serverUrl);
    }
    if (!ok) { lastPushMsg = "bad SERVER_URL"; return false; }
    http.setTimeout(15000);
    http.addHeader("Content-Type", "application/json");
    http.addHeader("Accept", "application/json");
    http.addHeader("X-Api-Key", cfg.ingestKey);
    int code = http.POST(body);
    String resp = code > 0 ? http.getString() : http.errorToString(code);
    http.end();

    lastPushCode = code;
    lastPushMsg = resp.substring(0, 160);
    Serial.printf("[push] %d record(s) -> HTTP %d %s\n", count, code, lastPushMsg.c_str());
    if (code != 200) return false;

    memmove(&records[0], &records[count], sizeof(Record) * (recordCount - count));
    recordCount -= count;
    scanPending = false;
    lastPushOkEpoch = nowEpoch();
    yield();
  }
  return true;
}

String escJson(String s) {
  s.replace("\\", "\\\\"); s.replace("\"", "\\\""); s.replace("\n", " ");
  return s;
}

void handleStatus() {
  String j = "{\"device_id\":\"" + deviceId + "\",\"fw\":\"" + FW_VERSION + "\",\"mac\":\"" + WiFi.macAddress() + "\"";
  j += ",\"wifi_ok\":" + String(WiFi.status() == WL_CONNECTED ? "true" : "false");
  j += ",\"config_synced\":" + String(configSynced ? "true" : "false");
  j += ",\"ssid\":\"" + escJson(WiFi.SSID()) + "\"";
  j += ",\"ip\":\"" + WiFi.localIP().toString() + "\",\"rssi\":" + String(WiFi.RSSI());
  j += ",\"time_synced\":" + String(nowEpoch() ? "true" : "false") + ",\"uptime_s\":" + String(millis() / 1000);
  j += ",\"buffered_records\":" + String(recordCount) + ",\"dropped_records\":" + String(droppedRecords);
  j += ",\"wifi_devices\":" + String(wifiDevices) + ",\"scanning\":" + String(sc.active ? "true" : "false");
  j += ",\"next_push_in_s\":" + String((long)(nextPushAt - millis()) / 1000);
  j += ",\"last_push_code\":" + String(lastPushCode) + ",\"last_push_ok\":" + String(lastPushOkEpoch);
  j += ",\"last_push_msg\":\"" + escJson(lastPushMsg) + "\"";
  j += ",\"server\":\"" + escJson(String(cfg.serverUrl)) + "\"";
  j += ",\"ingest_key\":\"" + escJson(String(cfg.ingestKey)) + "\"";
  j += ",\"hash_salt\":\"" + escJson(String(cfg.hashSalt)) + "\"}";
  server.send(200, "application/json", j);
}

// Push now (for testing): http://<board-ip>/push
void handlePushNow() {
  if (win.n) closeRecord();
  bool ok = pushAll();
  nextPushAt = millis() + (ok ? cfg.pushIntervalMs : RETRY_INTERVAL_MS);
  handleStatus();
}

void calibrate() {
  mq2Base = readAvg(CH_MQ2);
  mq135Base = readAvg(CH_MQ135);
  calibrated = true;
  Serial.printf("Baseline  MQ-2: %d  MQ-135: %d\n", mq2Base, mq135Base);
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
  } else pressedAt = 0;
}

void setup() {
  Serial.begin(115200);
  char idbuf[16];
  snprintf(idbuf, sizeof(idbuf), "node-%06x", ESP.getChipId());
  deviceId = idbuf;
  Serial.printf("\n=== Multi-Sensor Dashboard === device %s, fw %s\n", deviceId.c_str(), FW_VERSION);

  for (int i = 0; i < 4; i++) pinMode(MUX_S[i], OUTPUT);
  pinMode(PIR_PIN, INPUT);
  pinMode(VIB_PIN, INPUT);
  pinMode(RESET_BTN, INPUT_PULLUP);
  pinMode(LED_BUILTIN, OUTPUT);
  digitalWrite(LED_BUILTIN, HIGH);
  attachInterrupt(digitalPinToInterrupt(VIB_PIN), onVibration, RISING);

  loadConfig();

  WiFi.hostname(HOSTNAME);
  WiFi.setPhyMode(WIFI_PHY_MODE_11G);  // 802.11n on ESP8266 + some TP-Link routers = unreachable board
  WiFiManager wm;
  wm.setConfigPortalTimeout(300);

  Serial.printf("Connecting... if no saved WiFi, join '%s' (pass %s)\n", AP_SSID, AP_PASS);
  if (!wm.autoConnect(AP_SSID, AP_PASS)) { Serial.println("Setup timed out, restarting"); ESP.restart(); }

  // Also run own WiFi so phone can connect directly (bypasses router): http://192.168.4.1
  WiFi.mode(WIFI_AP_STA);
  WiFi.softAP("MQ2-Sensor", AP_PASS);
  Serial.println("Direct WiFi 'MQ2-Sensor' (pass 12345678) -> http://192.168.4.1");

  WiFi.setSleepMode(WIFI_NONE_SLEEP);  // stay reachable (modem sleep drops incoming requests)
  WiFi.setAutoReconnect(true);
  Serial.print("Connected to "); Serial.println(WiFi.SSID());
  Serial.print("Open: http://"); Serial.println(WiFi.localIP());
  if (MDNS.begin(HOSTNAME)) { MDNS.addService("http", "tcp", 80); Serial.printf("   or: http://%s.local\n", HOSTNAME); }

  configTime(0, 0, "pool.ntp.org", "time.google.com");   // UTC epoch for record timestamps
  fetchRemoteConfig();
  Serial.printf("Pushing to %s every %lu min\n", cfg.serverUrl, cfg.pushIntervalMs / 60000);

  server.on("/", []() { server.send_P(200, "text/html", PAGE); });
  server.on("/data", handleData);
  server.on("/status", handleStatus);
  server.on("/sync", []() { fetchRemoteConfig(); handleStatus(); });
  server.on("/push", handlePushNow);
  server.on("/server", []() {
    if (server.hasArg("url") && server.arg("url").length())   strlcpy(cfg.serverUrl, server.arg("url").c_str(), sizeof(cfg.serverUrl));
    if (server.hasArg("key") && server.arg("key").length())   strlcpy(cfg.ingestKey, server.arg("key").c_str(), sizeof(cfg.ingestKey));
    if (server.hasArg("salt") && server.arg("salt").length()) strlcpy(cfg.hashSalt, server.arg("salt").c_str(), sizeof(cfg.hashSalt));
    saveConfig();
    server.send(200, "text/plain", "ok");
  });
  server.on("/wifi-reset", []() {
    server.send(200, "text/plain", "Resetting WiFi...");
    delay(300);
    WiFiManager wm;
    wm.resetSettings();
    delay(300);
    ESP.restart();
  });
  server.on("/calibrate", []() { calibrate(); server.send(200, "text/plain", "ok"); });
  server.on("/settings", []() {
    int a = server.arg("mq2").toInt(), b = server.arg("mq135").toInt(), c = server.arg("sound").toInt();
    if (a >= 10 && a <= 900) mq2Offset = a;
    if (b >= 10 && b <= 900) mq135Offset = b;
    if (c >= 5 && c <= 1023) soundThreshold = c;
    server.send(200, "text/plain", "ok");
  });
  server.begin();
  warmupStart = millis();
  resetWindow();
  lastRecordAt = millis();
  lastScanAt = millis() - cfg.scanIntervalMs + 30000;   // first WiFi scan 30 s after boot
  nextPushAt = millis() + cfg.pushIntervalMs;
}

void loop() {
  server.handleClient();
  MDNS.update();
  checkResetButton();

  static unsigned long lastArp = 0;
  if (millis() - lastArp > 3000) { lastArp = millis(); announceArp(); }

  // Digital sensors: check every loop
  static unsigned long seenVib = 0;
  if (vibCount != seenVib) { seenVib = vibCount; lastVibration = millis(); }
  static unsigned long lastLoop = millis();
  unsigned long now = millis();
  bool wasMotion = motion;
  motion = digitalRead(PIR_PIN) == HIGH;
  if (motion) { lastMotion = now; win.motionMs += now - lastLoop; }
  if (motion && !wasMotion) win.motionEvents++;
  lastLoop = now;

  // Analog sensors via mux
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
  }

  // ---- Research logging ----
  if (millis() - lastRecordAt >= cfg.recordIntervalMs) { lastRecordAt += cfg.recordIntervalMs; closeRecord(); }

  if (!sc.active && millis() - lastScanAt >= cfg.scanIntervalMs) { lastScanAt = millis(); startScan(); }
  stepScan();

  if (!sc.active && (long)(millis() - nextPushAt) >= 0) {
    bool ok = pushAll();
    nextPushAt = millis() + (ok ? cfg.pushIntervalMs : RETRY_INTERVAL_MS);
  }
}
