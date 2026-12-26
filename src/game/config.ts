// Every number that changes how the game feels. Edit, save, and the page reloads.
export const CONFIG = {
  // Speed, in metres per second. The bus averages about 20.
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

  // Traffic, in metres.
  firstVehicleAt: 45,
  bumperGap: 1, // inside a jam: so small that a jam works as one long roof
  patternGap: 12, // between patterns: one roof jump
  emptyBeforeFinish: 40,
};
