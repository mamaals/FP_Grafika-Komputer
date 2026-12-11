import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3, PerspectiveCamera, Scene, Vector3 } from 'three';
import { Player } from '../src/player.js';

const slab = (bottom, top) => new Box3(new Vector3(-7, bottom, -8), new Vector3(7, top, 3));
const floor = slab(-0.096, 0.064);
const ceiling = slab(3.95, 4.10);
const backWall = { minX: -7, maxX: 7, minZ: -8.2, maxZ: -8, height: 4 };

function createPlayer() {
  const camera = new PerspectiveCamera(51, 16 / 9, 0.08, 125);
  const player = new Player(new Scene(), new EventTarget(), camera, [backWall], () => {}, [floor, ceiling]);
  player.setMode('third');
  return player;
}

test('third-person camera stops at the floor and ceiling at extreme pitch', () => {
  const player = createPlayer();
  player.place([0, 0, -3], 0, 1.18);
  assert.ok(player.camera.position.y > floor.max.y + player.camera.near);
  player.place([0, 0, -3], 0, -1.18);
  assert.ok(player.camera.position.y < ceiling.min.y - player.camera.near);
});

test('third-person camera stops before a wall and stays above ground outside', () => {
  const player = createPlayer();
  player.place([0, 0, -7.5], Math.PI, 0);
  assert.ok(player.camera.position.z > backWall.maxZ + player.camera.near);
  player.place([0, 0, 12], 0, 1.18);
  assert.ok(player.camera.position.y > player.camera.near);
  player.place([0, 0, 12], 0, 0);
  assert.ok(player.camera.position.z > 15);
});

test('first-person view keeps its position and full pitch range', () => {
  const player = createPlayer();
  player.setMode('first');
  for (const pitch of [-1.18, 1.18]) {
    player.place([0, 0, -3], 0, pitch);
    assert.ok(player.camera.position.equals(player.focusPoint));
    assert.ok(Math.abs(player.camera.getWorldDirection(new Vector3()).y - Math.sin(pitch)) < 1e-10);
  }
});
