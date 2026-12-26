// Every number that changes how the game feels. Edit, save, and the page reloads.
export const CONFIG = {
  // Player speed, in metres per second. The bus averages about 20.
  groundSpeed: 19.4, // on an empty road
  trafficSlowdown: 0.25, // how much full traffic slows the player on the road. Roofs are not affected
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

  // The Metrobüs slows down mainly at stations.
  busStationZone: 18, // metres before and after a station
  busStationSlowdown: 0.6, // 0.6 = passes the platform at 40% of its top speed
  busHalfLength: 9, // so that its middle, not its nose, is slowest at the platform
  // Keeping the race close: it waits longer at stations when ahead, and drives faster when behind.
  busLongestWait: 0.93,
  busGapForLongestWait: 25, // metres ahead
  busEaseOff: 0.2, // and up to 20% slower between stations when it is twice that far ahead
  busGapForDouble: 150, // smaller = reacts harder when it is behind
  busFastest: 1.35, // times its normal speed

  // Traffic, in metres and metres per second.
  trafficSpeedEmpty: 7, // when the İBB index is 0
  trafficSpeedFull: 2.5, // when the İBB index is 100
  trafficSway: 1, // jams creep this far forwards and back, like stop-and-go traffic
  trafficSwaySeconds: 7,
  firstVehicleAt: 45,
  bumperGap: 0.75, // inside a jam. Keep below 0.8 (the player's depth), or players fall between cars
  patternGap: 12, // between patterns in full traffic: one roof jump
  patternGapEmpty: 18, // on an empty road
};
