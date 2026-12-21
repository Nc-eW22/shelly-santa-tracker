# Shelly Santa Tracker

![Illustration of Santa's control room](docs/santa-control-room.jpg)
*Illustration*

A Christmas Eve tracker that runs on a Shelly Pill. Two Shelly scripts show where Santa is, how far away, when they reach you, the weather where they are and a joke, as nine virtual components in the Shelly app and web UI. **Santa's position is simulated**: it is computed on the device and is not Google's live route.

Status: demo. Tested on a PC with a mocked Shelly; not yet run on a Pill.

## Requirements
- Shelly Pill (Gen3)
- Firmware 2.2.0 or later (2.0.0 has managed components, but the group needs 2.2.0)
- 10 free virtual components (9 plus the group, which is the device maximum)
- Internet access

## Install
1. In the Pill's web UI, create a script named exactly `santa_sim` and paste in [scripts/santa_sim.js](scripts/santa_sim.js).
2. Create a second script, `santa_display`, and paste in [scripts/santa_display.js](scripts/santa_display.js).
3. Start `santa_sim` first, then `santa_display`.
4. Enable **Run on startup** for both.

## Config
At the top of `santa_display.js`:

| Key | Default | Meaning |
|---|---|---|
| `HOME_LAT`, `HOME_LNG` | Valletta | Used only if the Santa API gives no location |
| `TEST_MODE` | `true` | **Set to `false` on 24 December** |
| `TEST_SPEED` | `1` | Time compression, test mode only |
| `CYCLE_MS` | 60 s | Screen refresh and API poll |
| `PRE_POLL_MS` | 5 min | API poll before take-off |
| `WEATHER_MS` | 5 min | Weather refresh |
| `JOKE_EVERY_MS` | 10 min | Least time between jokes |

`santa_sim.js` has its own `CONFIG` (number of stops, gifts, "Nearby" distance in time).

### Test mode
`TEST_MODE: true` refreshes every 20 s, fetches weather every 60 s and a joke every refresh. With `TEST_SPEED: 1` you see the real countdown. Set `TEST_SPEED: 60` to play the whole flight in about 25 minutes, starting 30 flight-minutes before take-off.

### Icons
Each component has an icon set with `meta.ui.icon`, pointing at [icons/](icons/) in this repo. Whether the Shelly UI shows it is **not yet verified**.

If the UI misbehaves, replace the `@meta` block at the top of `santa_display.js` with the icon-free one at the bottom of the file (the steps are written there). It is a comment swap because `@meta` is static JSON and cannot read `CONFIG`.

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

## Develop
```
node tools/test_harness.js
```
Plays a full flight and checks offline, captive-portal, hung-call and missing-Sim cases.

## Data sources and credits
- [Google Santa Tracker](https://santatracker.google.com/) API: clock, take-off time and your approximate location
- [BigDataCloud](https://www.bigdatacloud.com/) reverse geocoding: place names
- [Open-Meteo](https://open-meteo.com/): weather
- [JokeAPI](https://jokeapi.dev/): jokes

Not affiliated with any of them, or with Shelly.

## Licence
[MIT](LICENSE)
