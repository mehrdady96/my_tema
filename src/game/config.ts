// Every number that changes how the game feels. Edit, save, and the page reloads.
export const CONFIG = {
  // Player speed, in metres per second. The bus averages about 20.
  groundSpeed: 18.4,
  roofSpeed: 23,

  // Jumping: about 2.6 m high and 0.83 s long.
  gravity: 30,
  jumpSpeed: 12.5,
  dropSpeed: 22, // pressing down in the air
  laneChangeSeconds: 0.16,

  // Forgiveness, so a nearly right jump still works.
  landingHelp: 0.4, // metres below a roof that still count as landing on it
  lateJumpSeconds: 0.1, // you can still jump this long after leaving an edge
  earlyJumpSeconds: 0.12, // a jump pressed this long before landing still happens

  // Crash: slow, then a moment when nothing can hit you.
  crashSpeedFactor: 0.25,
  crashSeconds: 2,
  protectionSeconds: 1,
  protectionClearAhead: 6, // protection lasts until this many metres ahead are free

  // The Metrobüs speeds up when it is behind the player and slows down when it is ahead.
  busGapForDouble: 150, // smaller = reacts harder, so the race stays closer
  busFastest: 1.35, // times its normal speed
  busSlowest: 0.75,
  busZoneEffect: 0.15, // how much live speeds per district matter (0.15 = up to 15%)
  busStationSlowdown: 0.25, // 25% slower when passing a station
  busStationMakeUp: 1.05, // 5% faster in between, so the whole trip still takes as long
  busStationZone: 20, // metres before and after a station
  busSprintFrom: 0.9, // the last part of the race ignores live speeds, so the finish is fair

  // Traffic, in metres and metres per second.
  trafficSpeedEmpty: 7, // when the İBB index is 0
  trafficSpeedFull: 2.5, // when the İBB index is 100
  trafficSway: 1, // jams creep this far forwards and back, like stop-and-go traffic
  trafficSwaySeconds: 7,
  firstVehicleAt: 45,
  bumperGap: 0.75, // inside a jam. Keep below 0.8 (the player's depth), or players fall between cars
  patternGap: 12, // between patterns: one roof jump
};
