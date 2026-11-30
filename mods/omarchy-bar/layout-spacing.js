// Generated from ui/layout-spacing.js. Edit that source, then run npm run sync-ui.
export const LAYOUT_GAP_SNAPSHOT = "omarchy.layout-gaps";

const fields = [
  ["desk", "padding"],
  ["desk", "gap"],
  ["sidebar", "gap"],
  ["sidebar-lists", "gap"],
  ["work", "gap"],
  ["work-body", "gap"],
  ["main", "gap"],
];

function find(node, id) {
  if (node?.id === id) return node;
  for (const child of node?.children ?? []) {
    const match = find(child, id);
    if (match) return match;
  }
  return null;
}

function gapFields(layout) {
  return fields.map(([id, key]) => {
    const node = find(layout, id);
    const owner = id === "main" ? node?.content?.pane : node;
    return { owner, key, name: `${id}.${key}` };
  });
}

export function layoutGapValues(layout) {
  const targets = gapFields(layout);
  if (targets.some(({ owner }) => !owner)) return null;
  return Object.fromEntries(targets.map(({ owner, key, name }) => [name, owner[key] ?? null]));
}

export function layoutGapsHidden(layout, snapshot) {
  const current = layoutGapValues(layout);
  return Boolean(current && snapshot && Object.keys(current).every((name) =>
    Object.hasOwn(snapshot, name) && current[name] === 0));
}

export function setLayoutGaps(layout, values) {
  for (const { owner, key, name } of gapFields(layout)) {
    if (!owner) continue;
    const value = values === 0 ? 0 : values[name];
    if (value == null) delete owner[key];
    else owner[key] = value;
  }
}
