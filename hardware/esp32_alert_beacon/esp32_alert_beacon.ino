/*
 * SURAKSHA-VRU — ESP32 Preventive Warning Beacon (UNVERIFIED PROTOTYPE SCAFFOLD)
 *
 * STATUS: NOT HARDWARE-TESTED. No physical ESP32 board was connected during authoring.
 * Never mark alert delivery ACKNOWLEDGED in production unless a real connected device
 * emits a matching ACK JSON line/response.
 *
 * Hardware pin mapping (adjust to match your relay/LED/buzzer driver circuit):
 *   GPIO 25 -> Green / Amber LED (CAUTION) via current-limiting resistor
 *   GPIO 26 -> Red Warning LED (HIGH_RISK) via current-limiting resistor
 *   GPIO 27 -> Active buzzer (through transistor driver if > 12 mA)
 *
 * Serial protocol (115200 baud, newline-delimited JSON):
 *   Input:  {"event_id":"evt-1","risk_level":"HIGH_RISK","duration_ms":1500}
 *   Output: {"device_id":"esp32-beacon-01","event_id":"evt-1","delivery_status":"ACKNOWLEDGED","risk_level":"HIGH_RISK"}
 *           or {"device_id":"esp32-beacon-01","event_id":"evt-2","delivery_status":"COOLDOWN_SUPPRESSED"}
 *
 * Safety invariants:
 *   - Fails safe to ALL OFF after alert duration expires (no stuck siren/strobe).
 *   - Enforces minimum cooldown between repeated HIGH_RISK/CAUTION triggers to avoid
 *     startling road users.
 *   - Contains NO hardcoded Wi-Fi credentials or API keys.
 */

#include <Arduino.h>

static const char* DEVICE_ID = "esp32-beacon-01";
static const int PIN_LED_CAUTION = 25;
static const int PIN_LED_HIGH    = 26;
static const int PIN_BUZZER      = 27;

static const unsigned long DEFAULT_DURATION_MS = 1500UL;
static const unsigned long MAX_DURATION_MS     = 5000UL;
static const unsigned long COOLDOWN_MS         = 4000UL;

unsigned long alertActiveUntilMs = 0;
unsigned long lastTriggerMs      = 0;
bool alertActive                 = false;

String serialLine;

void outputsOff() {
  digitalWrite(PIN_LED_CAUTION, LOW);
  digitalWrite(PIN_LED_HIGH, LOW);
  digitalWrite(PIN_BUZZER, LOW);
  alertActive = false;
}

String extractJsonString(const String& json, const char* key) {
  String pattern = String("\"") + key + "\"";
  int idx = json.indexOf(pattern);
  if (idx < 0) return "";
  int colon = json.indexOf(':', idx + pattern.length());
  if (colon < 0) return "";
  int firstQuote = json.indexOf('"', colon + 1);
  if (firstQuote < 0) return "";
  int secondQuote = json.indexOf('"', firstQuote + 1);
  if (secondQuote < 0) return "";
  return json.substring(firstQuote + 1, secondQuote);
}

unsigned long extractDurationMs(const String& json) {
  String pattern = "\"duration_ms\"";
  int idx = json.indexOf(pattern);
  if (idx < 0) return DEFAULT_DURATION_MS;
  int colon = json.indexOf(':', idx + pattern.length());
  if (colon < 0) return DEFAULT_DURATION_MS;
  long val = json.substring(colon + 1).toInt();
  if (val <= 0) return DEFAULT_DURATION_MS;
  if ((unsigned long)val > MAX_DURATION_MS) return MAX_DURATION_MS;
  return (unsigned long)val;
}

void emitAck(const String& eventId, const String& status, const String& riskLevel) {
  Serial.print("{\"device_id\":\"");
  Serial.print(DEVICE_ID);
  Serial.print("\",\"event_id\":\"");
  Serial.print(eventId);
  Serial.print("\",\"delivery_status\":\"");
  Serial.print(status);
  Serial.print("\",\"risk_level\":\"");
  Serial.print(riskLevel);
  Serial.println("\"}");
}

void handleCommand(const String& line) {
  String eventId = extractJsonString(line, "event_id");
  String riskLevel = extractJsonString(line, "risk_level");
  unsigned long durationMs = extractDurationMs(line);

  if (eventId.length() == 0 || riskLevel.length() == 0) {
    emitAck("unknown", "REJECTED_INVALID_PAYLOAD", riskLevel);
    return;
  }

  unsigned long now = millis();
  if (riskLevel == "OFF" || riskLevel == "NORMAL" || riskLevel == "LOW") {
    outputsOff();
    emitAck(eventId, "ACKNOWLEDGED", riskLevel);
    return;
  }

  if (lastTriggerMs != 0 && (now - lastTriggerMs) < COOLDOWN_MS) {
    emitAck(eventId, "COOLDOWN_SUPPRESSED", riskLevel);
    return;
  }

  outputsOff();
  if (riskLevel == "CAUTION" || riskLevel == "MEDIUM") {
    digitalWrite(PIN_LED_CAUTION, HIGH);
  } else if (riskLevel == "HIGH_RISK" || riskLevel == "HIGH") {
    digitalWrite(PIN_LED_HIGH, HIGH);
    digitalWrite(PIN_BUZZER, HIGH);
  } else {
    emitAck(eventId, "REJECTED_UNKNOWN_RISK_LEVEL", riskLevel);
    return;
  }

  lastTriggerMs = now;
  alertActiveUntilMs = now + durationMs;
  alertActive = true;
  emitAck(eventId, "ACKNOWLEDGED", riskLevel);
}

void setup() {
  pinMode(PIN_LED_CAUTION, OUTPUT);
  pinMode(PIN_LED_HIGH, OUTPUT);
  pinMode(PIN_BUZZER, OUTPUT);
  outputsOff();

  Serial.begin(115200);
  delay(200);
  Serial.println("{\"device_id\":\"esp32-beacon-01\",\"status\":\"READY\",\"mode\":\"SERIAL_ONLY_SCAFFOLD\"}");
}

void loop() {
  if (alertActive && (long)(millis() - alertActiveUntilMs) >= 0) {
    outputsOff();
  }

  while (Serial.available() > 0) {
    char c = (char)Serial.read();
    if (c == '\n') {
      serialLine.trim();
      if (serialLine.length() > 0) {
        handleCommand(serialLine);
      }
      serialLine = "";
    } else if (serialLine.length() < 512) {
      serialLine += c;
    }
  }
}
