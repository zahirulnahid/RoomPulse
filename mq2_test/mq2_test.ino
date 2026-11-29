/*
  MQ-2 Gas Sensor Test - NodeMCU ESP8266
  Wiring:
    MQ-2 VCC -> NodeMCU VIN (5V)
    MQ-2 GND -> NodeMCU GND
    MQ-2 AO  -> NodeMCU A0  (preferably via 10k/20k divider)

  Open Serial Monitor at 115200 baud.
*/

#define MQ2_PIN A0

const unsigned long WARMUP_MS = 60000;  // 60s heater warm-up
const int SAMPLES = 10;                 // readings averaged per loop
const int ALERT_OFFSET = 150;           // rise above clean-air baseline = alert

int baseline = 0;

int readAverage() {
  long sum = 0;
  for (int i = 0; i < SAMPLES; i++) {
    sum += analogRead(MQ2_PIN);
    delay(10);
  }
  return sum / SAMPLES;
}

void setup() {
  Serial.begin(115200);
  delay(500);
  pinMode(LED_BUILTIN, OUTPUT);
  digitalWrite(LED_BUILTIN, HIGH);  // LED off (active LOW)

  Serial.println();
  Serial.println("=== MQ-2 Test ===");
  Serial.println("Warming up sensor, keep it in clean air...");

  for (unsigned long t = 0; t < WARMUP_MS; t += 5000) {
    Serial.printf("  %lus left | raw: %d\n", (WARMUP_MS - t) / 1000, analogRead(MQ2_PIN));
    delay(5000);
  }

  baseline = readAverage();
  Serial.printf("Clean-air baseline: %d\n", baseline);
  Serial.printf("Alert threshold:    %d\n", baseline + ALERT_OFFSET);
  Serial.println("Ready! Bring gas (unlit lighter) near the sensor.");
  Serial.println();
}

void loop() {
  int value = readAverage();
  float voltage = value * (3.3 / 1023.0);  // voltage at A0 pin
  int percent = map(value, 0, 1023, 0, 100);
  bool alert = value > baseline + ALERT_OFFSET;

  // Simple bar graph
  String bar = "";
  for (int i = 0; i < percent / 5; i++) bar += "#";

  Serial.printf("Raw: %4d | %.2fV | %3d%% | %-20s | %s\n",
                value, voltage, percent, bar.c_str(),
                alert ? "!!! GAS DETECTED !!!" : "Clean");

  digitalWrite(LED_BUILTIN, alert ? LOW : HIGH);  // LED on when gas detected

  delay(500);
}
