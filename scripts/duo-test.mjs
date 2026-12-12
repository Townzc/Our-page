// node --experimental-strip-types --test scripts/duo-test.mjs
import assert from "node:assert/strict";
import test from "node:test";
import { allHearts, arrived, blankInput, bridgeOpen, newWorld, stages, step } from "../components/duo/game.ts";

for (const [level, stage] of stages.entries()) {
  test(stage.title, () => {
    const world = newWorld(level);
    const effects = [];
    let won = false;

    // Walk toward each x coordinate, releasing the keys a few pixels early to
    // allow for momentum. A null target leaves that player's keys untouched.
    function go(a, b, jump = true, ticks = 130) {
      for (let i = 0; i < ticks && !won; i++) {
        const keys = [a, b].map((target, id) => {
          if (target === null) return blankInput();
          const dx = target - world.players[id].x;
          return { left: dx < -6, right: dx > 6, jump: jump && i === 0 };
        });
        won = step(world, keys, 1 / 120, sound => effects.push(sound));
      }
    }
    const mirror = (x, jump, ticks) => go(x, 480 - x, jump, ticks);

    if (level === 0) {
      mirror(60, false, 35);
      mirror(144);
      mirror(228, true, 165);
    } else if (level === 1) {
      assert.equal(bridgeOpen(world), false);
      go(60, 63, false, 46);
      go(146, 145);
      go(65, null);
      go(133, null);
      assert.equal(world.lights, 1);
      assert.ok(bridgeOpen(world));
      go(null, 246);
      go(null, 347);
      assert.equal(world.lights, 3);
      go(241, null, false);
      go(347, 435);
      assert.ok(bridgeOpen(world), "bridge stays open after both leave the switches");
      go(432, null, true, 180);
    } else if (level === 2) {
      mirror(57, false, 35);
      mirror(155);
      assert.deepEqual(world.players.map(p => p.floor), [1, 3]);
      mirror(233, true, 300);
      assert.equal(effects.filter(s => s === "spring").length, 2);
    } else if (level === 3) {
      for (const x of [137, 50, 124]) mirror(x);
      assert.equal(bridgeOpen(world), false);
      mirror(35);
      assert.equal(world.lights, 3);
      mirror(137);
      assert.ok(bridgeOpen(world));
      mirror(228, true, 190);
    }

    assert.ok(!effects.includes("water"));
    assert.equal(world.hearts, allHearts(world));
    assert.ok(world.players.every(player => arrived(world, player)));
    assert.ok(won);
  });
}

test("落水不丢爱心，复位后可以继续", () => {
  const world = newWorld(0);
  const inputs = [blankInput(), blankInput()];
  const effects = [];
  const tick = () => step(world, inputs, 1/120, s => effects.push(s));
  inputs[0].right = true;
  for (let i=0; i<24; i++) tick();
  inputs[0].jump = true;
  for (let i=0; i<210 && !world.players[0].respawn; i++) tick();
  assert.ok(effects.includes("water"));
  inputs[0] = blankInput();
  for (let i=0; i<60; i++) tick();
  assert.equal(world.hearts, 1);
  assert.equal(world.players[0].floor, 0);
  assert.equal(world.players[0].x, 40);
});
