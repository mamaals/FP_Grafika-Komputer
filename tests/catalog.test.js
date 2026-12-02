import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import test from 'node:test';
import { DISPLAY_PRODUCTS, PRODUCTS } from '../src/products.js';
import { cameras } from '../src/simulation/cameras.ts';

test('each showroom camera has a distinct matching simulator preset and photo', () => {
  const ids = PRODUCTS.map(({ id }) => id);
  assert.equal(ids.length, 34);
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(ids.toSorted(), cameras.map(({ id }) => id).toSorted());
  for (const id of ids) {
    assert.ok(existsSync(new URL(`../public/camera-images/${id}.webp`, import.meta.url)), id);
  }

  const h8cDisplay = DISPLAY_PRODUCTS.find(({ name }) => name === 'H8c 2K+');
  const h8cFullHD = PRODUCTS.find(({ name }) => name === 'H8C');
  assert.equal(cameras.find(({ id }) => id === h8cDisplay.id).resolution.width, 2560);
  assert.equal(cameras.find(({ id }) => id === h8cFullHD.id).resolution.width, 1920);
});
