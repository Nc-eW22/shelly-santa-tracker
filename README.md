# Shelly Santa Tracker

![Illustration of Santa's control room](docs/santa-control-room.jpg)
*Illustration*

A Christmas Eve tracker that runs on a Shelly Pill. Two Shelly scripts show where Santa is, how far away, when they reach you, the weather where they are and a joke, as nine virtual components in the Shelly app and web UI. **Santa's position is simulated** on the device; it is not live tracking. The stops, their times and the gift totals come from the route published by [Google Santa Tracker](https://santatracker.google.com/) (every second stop), with our own funny places added.

Status: demo. Tested on a PC with a mocked Shelly, and started on a Pill (firmware 2.2.0) before take-off. A full flight has not been watched on the device.

## Requirements
- Shelly Pill (Gen3)
- Firmware 2.2.0 or later (2.0.0 has managed components, but the group needs 2.2.0)
- 10 free virtual components (9 plus the group, which is the device maximum)
- Internet access

## Install
1. In the Pill's web UI, create a script named exactly `santa_sim` and paste in [scripts/santa_sim.js](scripts/santa_sim.js).
2. Create a second script, `santa_display`, and paste in [scripts/santa_display.js](scripts/santa_display.js).
3. Start `santa_sim` first, then `santa_display`.
4. When you are happy with it, you can enable **Run on startup** for both.

## Config
At the top of `santa_display.js`:

| Key | Default | Meaning |
|---|---|---|
| `ICONS` | `true` | Component icons |
| `HOME_LAT`, `HOME_LNG` | London | Used only if neither the device nor the Santa API gives a location |
| `TEST_MODE` | `true` | **Set to `false` on 24 December** |
| `TEST_SPEED` | `1` | Time compression, test mode only |
| `CYCLE_MS` | 60 s | Screen refresh and API poll |
| `PRE_POLL_MS` | 5 min | API poll before take-off |
| `WEATHER_MS` | 5 min | Weather refresh |
| `JOKE_EVERY_MS` | 10 min | Least time between jokes |

`santa_sim.js` has its own `CONFIG` (number of stops, gifts, "Nearby" distance in time).

### Test mode
To start a demo without editing the script, open this in a browser (`ID` is the Display script's id):

```
http://<pill-ip>/rpc/Script.Eval?id=ID&code=%22CONFIG.TEST_SPEED=60;startMs=Date.now()%22
http://<pill-ip>/rpc/Script.Eval?id=ID&code=%22CONFIG.TEST_SPEED=1%22
```

The first starts it, the second goes back to real time. It needs `TEST_MODE: true`.

`TEST_MODE: true` refreshes every 20 s, fetches weather every 60 s and a joke every refresh. With `TEST_SPEED: 1` you see the real countdown. Set `TEST_SPEED: 60` to play the whole flight in about 25 minutes, starting 30 flight-minutes before take-off.

### Icons
Each component gets an icon from [icons/](icons/), set by the Display when it starts. Set `ICONS: false` and restart the script to remove them.

## Pill quirks worth knowing
Found on a Pill with firmware 2.2.0:
- A component's `meta` must be under 512 bytes, and `setConfig` from a script fails silently. Seven image links do not fit, so `Status` has emoji titles and no images.
- `@meta` is cut off after about 1 KB, silently: later components are never created. So `@meta` holds only names and types.
- `Math.sin` and `Math.cos` return badly wrong values for negative angles.
- `Number("0737")` is read as octal (479).
- There is no `Math.atan2`, and `Math.atan` and `Math.asin` are inaccurate near 1.

The Sim wraps or replaces all of these.

## The nine lines

| Component | Shows |
|---|---|
| Countdown | `T-77:02` before take-off, `T+00:07` after |
| Status | Grounded, Airborne, Delivering, Refuelling, Nearby, Here!, Finished |
| Santa is at | `Tokyo JP ☀️ 7°`, `✈️ Japan ☁️ 4°`, `Over Atlantic ☁️ 22°` |
| Distance | km from home |
| Reaches you in | `T-05:12 23:40`, then `Delivered` |
| Gifts | Gifts delivered so far |
| Speed | km/h |
| Santa's thought | A Christmas joke |
| Data | `Synced 05:52` or `Offline, last 14:03` |

`Status` is an enum, so you can attach a webhook to its `enum.change` event, for example when it becomes `Nearby`.

## Route
The stops live in a compact table inside `santa_sim.js`. The shipped table is based on Google's route.

- `node tools/build_route.js google` builds a fresh copy in `private/` (git-ignored).
- `node tools/build_route.js` replaces the table in `santa_sim.js` with our own route, which uses no Google data.

## Your stop
Santa counts down to the route stop nearest you. The location comes from the device's own setting (**Settings > Location**), so check it is right. The arrival time shows in the device's timezone.

## Develop
```
node tools/test_harness.js
```
Plays a full flight and checks offline, captive-portal, hung-call and missing-Sim cases.

## Data sources and credits
- [Google Santa Tracker](https://santatracker.google.com/) API: clock, take-off time and, if the device has no location set, your approximate location
- [BigDataCloud](https://www.bigdatacloud.com/) reverse geocoding: place names
- [Open-Meteo](https://open-meteo.com/): weather
- [JokeAPI](https://jokeapi.dev/): jokes

Not affiliated with any of them, or with Shelly.

## Licence
The code is [MIT](LICENSE). The route data taken from Google Santa Tracker is not ours and is not covered by that licence. Not affiliated with or endorsed by Google.
