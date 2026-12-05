/*
  Mux + pin diagnostic for the RoomPulse node.
  Prints every HP4067 channel (C0..C15) as  avg / min-max  over 30 ms,
  plus PIR (D0) and SW-420 (D7), every second.
  Wiring under test: SIG->A0, S0->D1, S1->D2, S2->D5, S3->D6, PIR->D0, SW-420->D7.
*/
const int MUX_S[4] = {D1, D2, D5, D6};

void selectChannel(int ch) {
  for (int i = 0; i < 4; i++) digitalWrite(MUX_S[i], (ch >> i) & 1);
  delayMicroseconds(100);
  analogRead(A0);
}

void setup() {
  Serial.begin(115200);
  for (int i = 0; i < 4; i++) pinMode(MUX_S[i], OUTPUT);
  pinMode(D0, INPUT);
  pinMode(D7, INPUT);
  delay(300);
  Serial.println("\n=== MUX SCAN ===  format: C<n>=avg(min-max)");
}

void loop() {
  for (int ch = 0; ch < 16; ch++) {
    selectChannel(ch);
    long sum = 0; int mn = 1024, mx = 0, n = 0;
    unsigned long t = millis();
    while (millis() - t < 30) {
      int v = analogRead(A0);
      sum += v; n++;
      if (v < mn) mn = v;
      if (v > mx) mx = v;
    }
    Serial.printf("C%d=%ld(%d-%d) ", ch, sum / n, mn, mx);
  }
  Serial.printf("| PIR(D0)=%d VIB(D7)=%d\n", digitalRead(D0), digitalRead(D7));
  delay(500);
}
