import asyncio
import websockets
import json
import math
import numpy as np
from collections import deque
from datetime import datetime

PH_THRESHOLD = 9.0
HEAVY_METAL_THRESHOLD = 0.5
SLOPE_WINDOW_SIZE = 600
ALERT_COOLDOWN = 30

CRITICAL_HEAVY_METAL_THRESHOLD = 1.0
CRITICAL_PH_THRESHOLD = 10.0
CRITICAL_RISING_MINUTES = 15
CRITICAL_MIN_SLOPE = 0.0005


def is_valid_float(value):
    if value is None:
        return False
    try:
        f = float(value)
        return math.isfinite(f)
    except (ValueError, TypeError):
        return False


class OutletData:
    def __init__(self, outlet_id):
        self.outlet_id = outlet_id
        self.ph_data = deque(maxlen=SLOPE_WINDOW_SIZE)
        self.heavy_metal_data = deque(maxlen=SLOPE_WINDOW_SIZE)
        self.timestamps = deque(maxlen=SLOPE_WINDOW_SIZE)
        self.last_alert_time = 0
        self.is_alerting = False
        self.consecutive_errors = 0
        self.max_consecutive_errors = 50
        
        self.rising_start_time = {}
        self.continuous_rising_minutes = {}
        self.is_critical_alerting = False
        self.last_critical_alert_time = 0

    def add_data(self, ph, heavy_metal, timestamp):
        self.ph_data.append(ph)
        self.heavy_metal_data.append(heavy_metal)
        self.timestamps.append(timestamp)

    def _clean_corrupted_data(self):
        valid_indices = []
        for i in range(len(self.ph_data)):
            ph_val = self.ph_data[i]
            hm_val = self.heavy_metal_data[i]
            ts_val = self.timestamps[i]
            if (math.isfinite(ph_val) and math.isfinite(hm_val)
                    and math.isfinite(ts_val) and ts_val > 0):
                valid_indices.append(i)

        if len(valid_indices) < len(self.ph_data):
            removed = len(self.ph_data) - len(valid_indices)
            print(f"Cleaning {removed} corrupted data points from outlet {self.outlet_id}")
            new_ph = deque(maxlen=SLOPE_WINDOW_SIZE)
            new_hm = deque(maxlen=SLOPE_WINDOW_SIZE)
            new_ts = deque(maxlen=SLOPE_WINDOW_SIZE)
            for i in valid_indices:
                new_ph.append(self.ph_data[i])
                new_hm.append(self.heavy_metal_data[i])
                new_ts.append(self.timestamps[i])
            self.ph_data = new_ph
            self.heavy_metal_data = new_hm
            self.timestamps = new_ts

    def calculate_slope(self, data, timestamps):
        if len(data) < 10:
            return 0

        try:
            x = np.array(timestamps, dtype=np.float64)
            y = np.array(data, dtype=np.float64)

            if not (np.all(np.isfinite(x)) and np.all(np.isfinite(y))):
                self._clean_corrupted_data()
                return 0

            x = (x - x[0]) / 1000.0

            if np.std(x) < 1e-10:
                return 0

            with np.errstate(all='raise'):
                slope, _ = np.polyfit(x, y, 1)

            if not math.isfinite(slope):
                return 0

            self.consecutive_errors = 0
            return slope

        except (np.linalg.LinAlgError, FloatingPointError, ValueError, OverflowError) as e:
            self.consecutive_errors += 1
            if self.consecutive_errors >= self.max_consecutive_errors:
                print(f"Outlet {self.outlet_id}: too many slope errors, resetting data")
                self.ph_data.clear()
                self.heavy_metal_data.clear()
                self.timestamps.clear()
                self.consecutive_errors = 0
            else:
                self._clean_corrupted_data()
            return 0

    def _check_continuous_rising(self, metric, current_value, slope, threshold, min_slope, current_time):
        if current_value > threshold and slope > min_slope:
            if metric not in self.rising_start_time or self.rising_start_time[metric] == 0:
                self.rising_start_time[metric] = current_time
                self.continuous_rising_minutes[metric] = 0
            else:
                duration_ms = current_time - self.rising_start_time[metric]
                self.continuous_rising_minutes[metric] = duration_ms / 60000.0
        else:
            self.rising_start_time[metric] = 0
            self.continuous_rising_minutes[metric] = 0

        return self.continuous_rising_minutes.get(metric, 0)

    def check_alert(self, current_time):
        if len(self.ph_data) < 10:
            return None, False

        ph_slope = self.calculate_slope(list(self.ph_data), list(self.timestamps))
        heavy_metal_slope = self.calculate_slope(list(self.heavy_metal_data), list(self.timestamps))

        if ph_slope == 0 and heavy_metal_slope == 0 and len(self.ph_data) >= 10:
            if self.consecutive_errors > 0:
                return None, False

        current_ph = self.ph_data[-1]
        current_heavy_metal = self.heavy_metal_data[-1]

        ph_rising_minutes = self._check_continuous_rising(
            'ph', current_ph, ph_slope, PH_THRESHOLD, 0.001, current_time
        )
        hm_rising_minutes = self._check_continuous_rising(
            'heavy_metal', current_heavy_metal, heavy_metal_slope, 
            HEAVY_METAL_THRESHOLD, 0.0001, current_time
        )

        max_rising_minutes = max(ph_rising_minutes, hm_rising_minutes)

        is_critical = (
            (current_heavy_metal > CRITICAL_HEAVY_METAL_THRESHOLD and 
             hm_rising_minutes >= CRITICAL_RISING_MINUTES and 
             heavy_metal_slope > CRITICAL_MIN_SLOPE) or
            (current_ph > CRITICAL_PH_THRESHOLD and 
             ph_rising_minutes >= CRITICAL_RISING_MINUTES and 
             ph_slope > 0.001)
        )

        ph_alert = current_ph > PH_THRESHOLD and ph_slope > 0.001
        heavy_metal_alert = current_heavy_metal > HEAVY_METAL_THRESHOLD and heavy_metal_slope > 0.0001

        should_alert = ph_alert or heavy_metal_alert

        critical_level = 'critical' if is_critical else 'warning' if should_alert else None

        if is_critical:
            cooldown = ALERT_COOLDOWN * 1000
            if current_time - self.last_critical_alert_time > cooldown:
                self.last_critical_alert_time = current_time
                self.is_critical_alerting = True
                self.is_alerting = True

                alert_type = []
                if ph_alert:
                    alert_type.append("ph")
                if heavy_metal_alert:
                    alert_type.append("heavy_metal")

                return {
                    "type": "alert",
                    "outletId": self.outlet_id,
                    "alertType": alert_type,
                    "ph": current_ph,
                    "phSlope": ph_slope,
                    "heavyMetal": current_heavy_metal,
                    "heavyMetalSlope": heavy_metal_slope,
                    "timestamp": current_time,
                    "criticalLevel": critical_level,
                    "continuousRisingMinutes": round(max_rising_minutes, 2),
                    "isCritical": True
                }, True
        elif should_alert:
            if current_time - self.last_alert_time > ALERT_COOLDOWN * 1000:
                self.last_alert_time = current_time
                self.is_alerting = True
                alert_type = []
                if ph_alert:
                    alert_type.append("ph")
                if heavy_metal_alert:
                    alert_type.append("heavy_metal")

                return {
                    "type": "alert",
                    "outletId": self.outlet_id,
                    "alertType": alert_type,
                    "ph": current_ph,
                    "phSlope": ph_slope,
                    "heavyMetal": current_heavy_metal,
                    "heavyMetalSlope": heavy_metal_slope,
                    "timestamp": current_time,
                    "criticalLevel": critical_level,
                    "continuousRisingMinutes": round(max_rising_minutes, 2),
                    "isCritical": False
                }, True
        else:
            if self.is_alerting:
                self.is_alerting = False
                self.is_critical_alerting = False
                return {
                    "type": "alert_resolved",
                    "outletId": self.outlet_id,
                    "timestamp": current_time
                }, True

        return None, False


class TrendAnalyzer:
    def __init__(self, gateway_url):
        self.gateway_url = gateway_url
        self.outlets = {}

    def get_outlet(self, outlet_id):
        if outlet_id not in self.outlets:
            self.outlets[outlet_id] = OutletData(outlet_id)
        return self.outlets[outlet_id]

    async def connect(self):
        while True:
            try:
                async with websockets.connect(
                    self.gateway_url,
                    extra_headers={"X-Client-Type": "python"}
                ) as websocket:
                    print("Connected to gateway")
                    await websocket.send(json.dumps({"type": "register", "clientType": "python"}))
                    await self.listen(websocket)
            except Exception as e:
                print(f"Connection error: {e}")
                print("Reconnecting in 5 seconds...")
                await asyncio.sleep(5)

    async def listen(self, websocket):
        async for message in websocket:
            try:
                data = json.loads(message)

                if data.get("type") == "ping":
                    await websocket.send(json.dumps({"type": "pong"}))
                    continue

                if data.get("type") == "initial":
                    continue

                await self.process_data(websocket, data)
            except json.JSONDecodeError as e:
                print(f"JSON parse error: {e}")
            except Exception as e:
                print(f"Error processing message: {e}")

    async def process_data(self, websocket, data):
        outlet_id = data.get("outletId")
        ph = data.get("ph")
        heavy_metal = data.get("heavyMetal")
        timestamp = data.get("timestamp")

        if not outlet_id or not is_valid_float(ph) or not is_valid_float(heavy_metal):
            return

        ph = float(ph)
        heavy_metal = float(heavy_metal)

        if not is_valid_float(timestamp):
            timestamp = datetime.now().timestamp() * 1000
        else:
            timestamp = float(timestamp)

        outlet = self.get_outlet(outlet_id)
        outlet.add_data(ph, heavy_metal, timestamp)

        try:
            alert, should_send = outlet.check_alert(timestamp)
        except Exception as e:
            print(f"Unexpected error in check_alert for outlet {outlet_id}: {e}")
            outlet._clean_corrupted_data()
            return

        if should_send and alert:
            try:
                await websocket.send(json.dumps(alert))
                if alert.get("isCritical"):
                    print(f"[CRITICAL] Alert sent for outlet {outlet_id}: {alert['alertType']}")
                    print(f"           Rising for {alert.get('continuousRisingMinutes', 0)} minutes")
                else:
                    print(f"Alert sent for outlet {outlet_id}: {alert['alertType']}")
            except Exception as e:
                print(f"Failed to send alert: {e}")


async def main():
    analyzer = TrendAnalyzer("ws://localhost:3001")
    await analyzer.connect()


if __name__ == "__main__":
    asyncio.run(main())
