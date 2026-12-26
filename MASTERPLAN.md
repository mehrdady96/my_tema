# METROBÜS RUN: Masterplan

Version 2, 26 December 2026. Built at the Istanbul Claude Build Day by a team of two.

> **If you are Claude and someone gave you this file:** you are helping one of two teammates build this game in about 90 minutes. Neither has built a game before; explain choices briefly and in plain language. Treat sections 3 to 7 as agreed unless your user changes them. Stay inside your user's half of the work (section 8), never change the shared contract (section 6) without telling them to agree it with the teammate, and prefer the smallest version that can be played. The base project already runs: live data, the start, race and result screens, and a placeholder game (section 8 says what is done).

---

## 1. The idea

**A real Metrobüs is leaving Beylikdüzü right now. Beat it to Söğütlüçeşme by running across the roofs of the E-5 traffic.**

It is a single-player 3D runner in the style of Subway Surfers, played in the browser on a phone or laptop. One race takes about three minutes.

**What makes it different: traffic is your road, not only your obstacle.** The Metrobüs has its own lane and barely notices traffic. You don't. On the ground you are slightly slower than the bus. On car roofs you are faster. So every İstanbullu's nightmare, a full E-5, becomes the thing that helps you win.

**Where the real data comes in:** live İBB and İETT data sets how full the road is, how fast the bus goes in each district, and which actual bus you are racing.

### Goals for today
1. Someone who has never seen the game understands it in 10 seconds.
2. A full race works from start to result screen, without crashes.
3. The live data is real, visible on screen, and changes how the race plays.

### Not today
Multiplayer, accounts, a shop, coins to spend, characters, missions, daily rewards, app stores, ads, and a full 75-minute race.

---

## 2. One race, from the player's view

1. **Start screen:** "Bus M3152 is at B. Sondurak. E-5 traffic: 72/100. Estimated trip: 82 min. Can you beat it?" One button: **KOŞ!**
2. **Countdown** at Beylikdüzü, with the Metrobüs beside you in its own lane.
3. **Run:** change lanes, jump onto cars, chain roofs, slide under signs. The bar at the top shows you and the bus moving along the real station list.
4. **Halfway drama:** the city walls, the Golden Horn, then the Bosphorus bridge, where the road switches from European to Asian traffic data.
5. **Finish** at Söğütlüçeşme: you win or lose by a number of seconds. **Run again** starts immediately.

---

## 3. Rules and numbers

These are starting values. Keep them all in `src/game/config.ts` so they can be tuned in seconds.

### Controls
| Action | Phone | Keyboard |
|---|---|---|
| Change lane | Swipe left / right | ← → or A D |
| Jump | Swipe up | ↑, W or Space |
| Slide (in the air: drop fast) | Swipe down | ↓ or S |

### Speed and race length
| Value | Setting | Why |
|---|---|---|
| Track length | 3,600 game metres | Stands for the real 48.5 km |
| Bus average speed | 3,600 ÷ race seconds (about 20 m/s) | The bus always finishes on time |
| Player on the ground | 18.4 m/s | Slower than the bus |
| Player on a roof | 23 m/s | Faster than the bus |
| Race length | 180 s + 0.5 s for each minute the live estimate is above 80 (below: subtract), kept within 170–190 s | Real conditions matter, but every race can be won |
| Crash | 25% speed for 2 s, then 1 s of protection | **Decided:** a crash costs time (about 28 m). It never ends the race |

In a 180-second race the player must spend about **35% of the time on roofs** to tie with the bus. At 50%, they can afford about four crashes.

**You lose only when the bus arrives first.** This is kinder than Subway Surfers and means every player sees the ending.

### Jumping and vehicles
Gravity 30 m/s², jump speed 12.5 m/s. That gives a jump about 2.6 m high, lasting 0.83 s.

| Object | Height | How to deal with it |
|---|---|---|
| Car, yellow taxi | 1.4 m | Jump onto it from the ground |
| Dolmuş, van | 2.2 m | Jump onto it from the ground, with good timing |
| Truck, city bus | 3.2 m | Reach the roof only from another roof, or go around |
| Roadworks barrier | 1.0 m | Jump over or change lane |
| Overhead sign | Blocks above 1.2 m from the surface you are on | Slide under it |

- **Landing on a roof:** counts if your feet are above the roof, or up to 0.4 m below it (the game lifts you up). Any lower is a crash.
- **Combo:** each new roof without touching the ground adds +1. It is only for score and sound, so it can't break the balance.

### Fairness rules for the traffic generator
1. Never block all three lanes with things that can't be passed.
2. Gaps inside a roof chain are at most 13 m (a roof jump covers about 19 m).
3. At least 1 second of warning before anything that needs a reaction.
4. Build the road from about 12 small hand-made patterns, picked at random, not from fully random cars.

### How live traffic changes the road
The İBB traffic index runs from 0 (empty) to 100 (full).

| Index | Feel | Generator |
|---|---|---|
| 0–30 | **Dodging game:** few cars, moving faster | Short roof chains, more coins on the ground |
| 31–60 | Mixed | Medium chains |
| 61–100 | **Rooftop game:** packed lanes, cars almost still | Long chains, but more trucks and overhead signs |

---

## 4. The route

All 44 stations below come from İETT's own service. Distances are straight lines between stations, so the real road is slightly longer.

| Zone | Stations | Real km | Look and event |
|---|---|---|---|
| 1. Beylikdüzü | B. Sondurak → Avcılar Merkez | 0–9.5 | Apartment blocks, malls. Easy start |
| 2. Küçükçekmece | Şükrübey → Cennet Mahallesi | 9.5–14.6 | Open view over the lake |
| 3. Sefaköy | Florya → Şirinevler | 14.6–20.6 | Dense blocks, billboards |
| 4. İncirli | Bahçelievler → Cevizlibağ | 20.6–26.8 | Busiest traffic patterns |
| 5. City walls | Topkapı → Ayvansaray | 26.8–30.3 | Old stone walls beside the road |
| 6. Golden Horn | Halıcıoğlu → Çağlayan | 30.3–35.3 | Water crossing, then hills |
| 7. Towers | Mecidiyeköy → Zincirlikuyu | 35.3–37.9 | Skyscrapers |
| 8. **Bosphorus bridge** | Zincirlikuyu → 15 Temmuz Şehitler Köprüsü | 37.9–42.2 | The big moment: towers, sea, sunset. European → Asian data |
| 9. Final sprint | Burhaniye → Söğütlüçeşme | 42.2–48.5 | Kadıköy, crowd, finish line |

**First version:** build four looks only: suburbs (zones 1–4), city walls (5–7), bridge (8), Kadıköy (9). Add others if there is time.

<details><summary>Full station list with distance in km</summary>

B.SONDURAK 0.0 · BEYKENT 0.4 · CUMHURİYET MAHALLESİ 1.4 · B.BELEDİYE 2.1 · BEYLİKDÜZÜ 2.8 · GÜZELYURT 3.6 · HARAMİDERE 4.2 · H.SANAYİ 5.2 · SAADETDERE MAHALLESİ 6.1 · MUSTAFA KEMALPAŞA 7.4 · CİHANGİR - ÜNİV.MAH. 8.2 · AVCILAR MRK.ÜNV.KMP. 9.5 · ŞÜKRÜBEY 10.1 · İBB SOSYAL TESİSLERİ 11.2 · KÜÇÜKÇEKMECE 13.5 · CENNET MAHALLESİ 14.6 · FLORYA 15.0 · BEŞYOL 16.1 · SEFAKÖY 16.6 · YENİBOSNA 19.8 · ŞİRİNEVLER 20.6 · BAHÇELİEVLER 22.3 · İNCİRLİ 23.3 · ZEYTİNBURNU 24.7 · MERTER 25.4 · CEVİZLİBAĞ 26.8 · TOPKAPI - ŞEHİT MUSTAFA CAMBAZ 27.6 · BAYRAMPAŞA - MALTEPE / KOÇ ÜNİVERSİTESİ HASTANESİ 28.2 · EDİRNEKAPI 29.5 · AYVANSARAY EYÜPSULTAN 30.3 · HALICIOĞLU 31.6 · OKMEYDANI 33.1 · DARÜLACEZE PERPA 33.9 · OKMEYDANI HASTANE 34.8 · ÇAĞLAYAN 35.3 · MECİDİYEKÖY 36.2 · ZİNCİRLİKUYU 37.9 · 15 TEMMUZ ŞEHİTLER KÖPRÜSÜ 42.2 · BURHANİYE 42.7 · ALTUNİZADE 43.8 · ACIBADEM 44.9 · UZUNÇAYIR 46.6 · FİKİRTEPE 47.6 · SÖĞÜTLÜÇEŞME 48.5

</details>

The same list, with coordinates, is in the project as `server/data/route.json`.

---

## 5. Live data

### What we tested on Saturday 26 December 2026, around 14:45

| Data | Service | Result |
|---|---|---|
| Metrobüs positions | İETT `GetHatOtoKonum_json` | **Works, no key needed.** 293 buses across the Metrobüs lines, 118 of them on 34G (Beylikdüzü–Söğütlüçeşme) |
| Traffic index | İBB `TrafficIndex_Sc1_Cont` | **Works, no key needed.** City 72, Asian side 74, European side 71 |
| Stations | İETT `DurakDetay_GYY` | **Works, no key needed.** 44 stations with coordinates |
| Traffic per road segment | İBB `SegmentData` | Needs a login. Not used |

**What we learned:**
- Positions refresh about **once a minute**, and are usually about a minute old. The bus in the game must therefore be simulated from live speeds; it can't be a live dot.
- Average speed over one minute was **35 km/h, stops included**. Over 48.5 km that is **about 82 minutes**. It's one sample, so the server should keep a running average.
- Browsers can't call these services directly (no CORS headers), so **our server must fetch the data**.

### How we use it
Every 60 seconds the server fetches bus positions and the traffic index, then:
1. compares each bus with its position a minute earlier to get its speed;
2. averages speed per zone over the last 10 minutes, so **the game bus is slow where real buses are slow right now** (a short zone can briefly have fewer than three buses; use the whole-trip average there);
3. estimates the full trip time, which sets the race length;
4. picks the rival: the 34G bus heading to Söğütlüçeşme that is closest to the first station;
5. uses the European index before the bridge and the Asian index after it.

**If a service fails:** use the last good data, then a saved example (`server/data/fallback.json`). The game always starts, and the screen says "live" or "recorded" honestly.

### Tested example
Node 24, no packages needed:

```js
const body = `<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/"><soap:Body>
<GetHatOtoKonum_json xmlns="http://tempuri.org/"><HatKodu>34G</HatKodu></GetHatOtoKonum_json>
</soap:Body></soap:Envelope>`;

const res = await fetch("https://api.ibb.gov.tr/iett/FiloDurum/SeferGerceklesme.asmx", {
  method: "POST",
  headers: {
    "Content-Type": "text/xml; charset=utf-8",
    SOAPAction: '"http://tempuri.org/GetHatOtoKonum_json"',
  },
  body,
  signal: AbortSignal.timeout(10_000),
});
const xml = (await res.text()).replaceAll("&quot;", '"').replaceAll("&amp;", "&");
const buses = JSON.parse(xml.match(/_jsonResult>(.*?)<\/GetHat/s)[1]);
// Each bus: { kapino: "M3152", enlem: latitude, boylam: longitude, hatkodu: "34G",
//             yon: "SÖĞÜTLÜÇEŞME", son_konum_zamani: "2026-12-26 14:42:58", yakinDurakKodu: "900412", ... }

const traffic = await (await fetch(
  "https://api.ibb.gov.tr/tkmservices/api/TrafficData/v1/TrafficIndex_Sc1_Cont"
)).json(); // { TI: city, TI_An: Asian side, TI_Av: European side }

console.log(buses.length, "buses,", "traffic", traffic.TI);
```

**İETT limits requests.** We hit "Rate limit exceeded" while testing. The server now sends one bus request a minute (line `34G` only), remembers it across restarts, and waits five minutes if the limit is reached. The limit's exact size is unknown. Two laptops on the same Wi-Fi probably share it, so **only Person B runs `npm run dev`; Person A runs `npm run dev:recorded`**.

**Not using Google Maps today:** it needs a billing account, and its car travel time isn't a Metrobüs travel time. İBB already gives us better data for this game.

**Before any public or commercial release:** confirm İBB's licence terms for these services. We haven't confirmed them.

---

## 6. Technical design

### Tools
| Part | Choice | Why |
|---|---|---|
| 3D graphics | **Three.js** | Runs in any phone browser, so people can play from a QR code. Claude can write, run and test it directly |
| Language | TypeScript | Catches mistakes when two people's code meets |
| Dev and build | Vite | Instant reload |
| Server | Node + Express | Fetches live data and protects the API key |
| AI voice (optional) | Claude Opus 5.6 | Bus driver commentary, section 7 |

**Why not Unity?** It's a strong choice for a store release. Today it would cost time on installing, learning the editor and exporting to phones, and Claude can't test it as easily.

### How the parts connect
```
İETT + İBB  ──every 60 s──►  Our server  ──GET /api/race──►  Browser game
                              │    ▲
                              ▼    │ POST /api/commentary (optional)
                         fallback   Claude
```
The game asks the server **once**, before the race. Nothing during the race depends on the internet.

### Files
```
istanbul-game/
  server/                         Person B
    index.ts                      web server, GET /api/race
    live.ts                       İETT + İBB data, speeds, RaceSetup
    data/route.json, fallback.json
  src/
    shared/types.ts               the contract             (both)
    main.ts                       switches screens         (both)
    game/                         Person A
      index.ts                    runRace(): placeholder to replace
      bus.ts                      busProgressAt(): where the bus is, from live speeds
    world/index.ts                createWorld(): road and city   (Person B)
    ui/                           screens, race display, all text (Person B)
```

### The contract between the two halves
It lives in `src/shared/types.ts`. Don't change it alone. In short:

- **`runRace(stage, setup, hud)`** in `src/game/index.ts` is the whole game. It resolves with a `RaceResult`. Person A replaces the inside and keeps the shape.
- **`RaceSetup`** has everything about the race: length in seconds, traffic for each side, zones and stations.
- **`hud.update(state)`** is called by the game every frame. Person B draws it.
- **`createWorld(scene, setup)`** adds light, road and city. The game calls `world.update(distance)` every frame.
- **Space:** the player runs from z = 0 to z = −3600, y is up, the road is at y = 0. Lanes are at x = −3.2, 0 and 3.2. The Metrobüs lane is at x = −8.
- **`VEHICLES`** has the size of every vehicle. Collisions and 3D models both use it, so they always match.

### Technical rules
- **Movement:** the player really moves along z and the camera follows. Reuse road pieces and cars instead of creating new ones.
- **Fast testing:** add `?fast=20` to the address to run a race 20 times faster. Keep this working.
- **Timing:** movement uses elapsed time, not frame count, so fast and slow phones play the same race.
- **Collisions:** simple boxes and heights per lane. No physics engine.
- **Repeated objects** (cars, buildings) use instancing. Target 60 frames per second on a laptop and at least 30 on a mid-range phone.
- **Art:** simple low-poly shapes built in code. No downloaded models, so no licence problems. Our own look, with nothing copied from Subway Surfers.

---

## 7. Claude in the game (optional)

A tired, funny Metrobüs driver, **Kaptan**, speaks twice:
- **Before the race:** one line using the live data ("Traffic is 72. I have my own lane. You have shoes.").
- **After the race:** one line about how you did, using `RaceResult`.

Rules: the race never waits for it, prewritten lines appear if it's slow or fails, and players can't type to it. The $100 API credit covers this easily. API keys live only in `.env`, are never shared in chat or Git, and **each teammate uses their own key**.

---

## 8. Who does what

| | **Person A: the run** | **Person B: the city and data** |
|---|---|---|
| Owns | `src/game/` | `server/`, `src/world/`, `src/ui/` |
| Builds | Movement, jumping, roofs, traffic patterns, collisions, bus race, tuning | Live data, `/api/race`, road and city look, vehicle models, screens, sound |
| Already done | Placeholder run, bus position from live speeds | Live data with fallback, start, race and result screens, basic road |
| Next | Three lanes, jumping, boxes to land on | City looks and vehicle models |

`src/main.ts` and `src/shared/types.ts` are shared: say so before you edit them.

**Working together:** one GitHub repository. Person A works on the `gameplay` branch and Person B on `city`. At every checkpoint below, merge both into `main`, then update both branches from it. The repository is public, so never commit keys or personal details.

---

## 9. 90-minute plan

| Time | Person A | Person B | Checkpoint |
|---|---|---|---|
| 0–5 | Get the project running | Share the project | Both see the start screen |
| 5–30 | Lanes, jump, boxes to land on, crash slowdown | Vehicle models, suburbs, city walls | **Boxes are fun to jump on.** Merge |
| 30–55 | Traffic patterns from live traffic, roof speed, bus race | Bridge, Kadıköy, Metrobüs model, online link | **A full race with real data.** Merge |
| 55–70 | Swipe controls, tuning | Phone check, sound | Someone else plays it on a phone |
| 70–80 | Fix what confused them | Kaptan, if there's time | Merge |
| 80–90 | **No new features.** Practise the demo | Record a backup video | Ready |

**If we're late, cut in this order:** Kaptan → sliding and overhead signs → extra city looks → sound.
**Never cut:** roof running, the bus race, real data on screen.

### Demo (60 seconds)
1. "This is a real Metrobüs, on the road right now." Show the start screen.
2. Play the first 30 seconds live and jump onto the roofs.
3. "The Metrobüs doesn't care about traffic. We use traffic to beat it."
4. Show the QR code: "Who can beat the bus?"

---

## 10. Risks

| Risk | What we do |
|---|---|
| Running on roofs isn't fun | Test it with plain boxes by minute 30, before any art |
| İBB services are slow, down, or block servers abroad | Saved fallback. Test from the online host early |
| Two people's code doesn't fit | Shared contract, separate folders, merges at checkpoints |
| Slow on phones | Test on a real phone by minute 55 |
| Too many ideas | The "Not today" list and the cut order |

---

## 11. Decisions to make together
1. **Race length:** three minutes (planned) or shorter, such as 90 seconds, for the demo?
2. **Language on screen:** Turkish for now. All text is in `src/ui/text.ts`, so English is a quick change.
3. **Online hosting:** our server fetches data every minute, so it needs a host that stays running, or a small change to suit Vercel.
4. **Name:** "Metrobüs Run" is a working title.

**Decided:** a crash costs time and never ends the race. Sunset look. Roles as in section 8.

---

## 12. After today
- **Next:** endless mode, race history by hour ("beat the 18:00 rush hour"), a daily race where everyone gets the same recorded conditions, saved best times.
- **Later:** characters, missions, more routes such as Marmaray or the ferries, Unity or a wrapped web app for the stores, licence confirmation with İBB and İETT.

---

## 13. First message to give your own Claude

**Person A**
> Read MASTERPLAN.md, then `src/shared/types.ts` and `src/game/index.ts`. I am Person A and own `src/game/`. Replace the placeholder inside runRace() with the first checkpoint: three lanes, keyboard controls, jumping, and plain boxes using the VEHICLES sizes that I can land on and run along. A crash slows me down and never ends the race. Put the numbers from section 3 in `src/game/config.ts`. No art yet. Work on the `gameplay` branch and start the project with `npm run dev:recorded`. Run it, test it, then tell me what to try.

**Person B**
> Read MASTERPLAN.md, then `src/shared/types.ts` and `src/world/index.ts`. I am Person B and own `server/`, `src/world/` and `src/ui/`. The live data and screens are done. Build the vehicle models and the four city looks next, and keep createWorld() working for the game.

### Running the project
```
npm install
npm run dev:recorded     Person A (saved data, no live requests)
npm run dev              Person B (live data)
```
Then open http://localhost:5173. No API key is needed.
