import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { LAYOUT_GAP_SNAPSHOT, layoutGapValues, layoutGapsHidden } from '../ui/layout-spacing.js';

const original = JSON.parse(await readFile(new URL('../layouts/omarchy.json', import.meta.url), 'utf8'));
const spacingUrl = new URL('../mods/omarchy-settings/layout-spacing.js', import.meta.url);
const source = await readFile(new URL('../mods/omarchy-settings/spacing.js', import.meta.url), 'utf8');
let backend;
globalThis.layoutSpacingTest = Object.fromEntries(['appHome', 'shared', 'setShared', 'readTextFile', 'writeTextFile']
  .map((name) => [name, (...args) => backend[name](...args)]));
const { changeLayoutGaps } = await import(`data:text/javascript,${encodeURIComponent(source
  .replace(/import (.*) from "herdr";/, 'const $1 = globalThis.layoutSpacingTest;')
  .replace('./layout-spacing.js', spacingUrl.href))}`);

function setup(layout, beforeWrite = () => {}) {
  const state = { layout: 'omarchy' };
  let raw = JSON.stringify(layout);
  backend = {
    appHome: () => '/test',
    shared: (key) => state[key],
    setShared: (key, value) => { state[key] = value; },
    readTextFile: async () => raw,
    writeTextFile: async (file, next, expected) => {
      assert.equal(file, '/test/layouts/omarchy.json');
      beforeWrite((value) => { raw = JSON.stringify(value); });
      if (expected !== raw) throw new Error('stale layout');
      raw = next;
    },
  };
  return { state, read: () => JSON.parse(raw) };
}

test('hides all layout gaps and restores custom values, including absent fields', async () => {
  const layout = structuredClone(original);
  const desk = layout.children.find(({ id }) => id === 'desk');
  desk.padding = [3, 17];
  desk.gap = 6;
  delete desk.children[0].gap;
  const { state, read } = setup(layout);

  await changeLayoutGaps(true);
  const hidden = read();
  assert.deepEqual(layoutGapValues(hidden), {
    'desk.padding': 0, 'desk.gap': 0, 'sidebar.gap': 0, 'sidebar-lists.gap': 0,
    'work.gap': 0, 'work-body.gap': 0, 'main.gap': 0,
  });
  assert.deepEqual(hidden.terminal_padding, layout.terminal_padding);
  const snapshot = state[LAYOUT_GAP_SNAPSHOT];
  assert.equal(layoutGapsHidden(hidden, snapshot), true);
  await changeLayoutGaps(true);
  assert.equal(state[LAYOUT_GAP_SNAPSHOT], snapshot);

  await changeLayoutGaps(false);
  assert.deepEqual(read(), layout);
  assert.equal(state[LAYOUT_GAP_SNAPSHOT], null);
});

test('retries a write conflict and restores values from the latest version', async () => {
  const edited = structuredClone(original);
  edited.background.image = 'chosen.webp';
  edited.children.find(({ id }) => id === 'desk').gap = 23;
  let writes = 0;
  const { state, read } = setup(original, (replace) => { if (++writes === 1) replace(edited); });

  await changeLayoutGaps(true);
  assert.equal(read().background.image, 'chosen.webp');
  assert.equal(state[LAYOUT_GAP_SNAPSHOT]['desk.gap'], 23);
  await changeLayoutGaps(false);
  assert.deepEqual(read(), edited);
});

test('a failed write leaves the previous state and can be retried', async () => {
  let fail = true;
  const { state, read } = setup(original, () => { if (fail) throw new Error('write failed'); });

  await assert.rejects(changeLayoutGaps(true), /write failed/);
  assert.equal(state[LAYOUT_GAP_SNAPSHOT], null);
  assert.deepEqual(read(), original);
  fail = false;
  await changeLayoutGaps(true);
  const snapshot = state[LAYOUT_GAP_SNAPSHOT];
  fail = true;
  await assert.rejects(changeLayoutGaps(false), /write failed/);
  assert.equal(layoutGapsHidden(read(), snapshot), true);
  assert.equal(state[LAYOUT_GAP_SNAPSHOT], snapshot);
});
