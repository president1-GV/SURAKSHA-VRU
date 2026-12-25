# ESP32 Preventive Warning Beacon (Unverified Hardware Scaffold)

> **Status: `NOT_HARDWARE_VERIFIED`** — No physical ESP32 board was connected during authoring (`COM_PORTS=NONE`). Do not mark any field alert as physically delivered until a real ESP32 device returns a matching `ACKNOWLEDGED` payload.

## Wiring (Verify Against Your Board & Driver Circuit)

| Signal | ESP32 GPIO | Hardware |
| --- | --- | --- |
| Caution indicator (`CAUTION` / `MEDIUM`) | `GPIO 25` | Amber LED + current-limiting resistor |
| High-risk indicator (`HIGH_RISK` / `HIGH`) | `GPIO 26` | Red LED + current-limiting resistor |
| Audible warning (`HIGH_RISK` / `HIGH`) | `GPIO 27` | Active buzzer (use transistor/MOSFET driver if load > 12 mA) |

## Flashing

1. Plug in your ESP32 board via USB and identify its `COM*` port (`[System.IO.Ports.SerialPort]::GetPortNames()` on Windows).
2. Open `esp32_alert_beacon.ino` in Arduino IDE (or `arduino-cli` with `esp32:esp32:esp32`).
3. Select the detected `COM*` port and upload.
4. Open Serial Monitor at `115200` baud.

## Test Command (Newline-Delimited JSON)

```json
{"event_id":"test-001","risk_level":"HIGH_RISK","duration_ms":1500}
```

Expected serial acknowledgement (only valid when returned by the real board):

```json
{"device_id":"esp32-beacon-01","event_id":"test-001","delivery_status":"ACKNOWLEDGED","risk_level":"HIGH_RISK"}
```

## Safety Notes

- Automatically clears all outputs after `duration_ms` (clamped to `5000 ms`).
- Enforces a `4000 ms` cooldown between repeated triggers to prevent alert fatigue or startling road users.
- Contains no hardcoded Wi-Fi passwords or API keys.
