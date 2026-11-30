import { appHome, readTextFile, writeTextFile, shared, setShared } from "herdr";
import { LAYOUT_GAP_SNAPSHOT, layoutGapsHidden, layoutGapValues, setLayoutGaps } from "./layout-spacing.js";

let saving = false;

export async function changeLayoutGaps(hide) {
  if (saving || shared("layout") !== "omarchy") return;
  saving = true;
  try {
    const file = `${appHome()}/layouts/omarchy.json`;
    for (let attempt = 0; attempt < 3; attempt++) {
      const raw = await readTextFile(file);
      const layout = JSON.parse(raw);
      const current = layoutGapValues(layout);
      if (!current) throw new Error("Could not find Omarchy's layout spacing fields.");

      const snapshot = shared(LAYOUT_GAP_SNAPSHOT);
      if (layoutGapsHidden(layout, snapshot) === hide) return;

      setLayoutGaps(layout, hide ? 0 : snapshot);
      // Save the original values before changing the file, which hot-reloads the layout.
      if (hide) setShared(LAYOUT_GAP_SNAPSHOT, current);
      try {
        await writeTextFile(file, JSON.stringify(layout, null, 2) + "\n", raw);
      } catch (error) {
        if (hide) setShared(LAYOUT_GAP_SNAPSHOT, snapshot ?? null);
        if (attempt === 2) throw error;
        continue;
      }
      if (!hide) setShared(LAYOUT_GAP_SNAPSHOT, null);
      return;
    }
  } finally {
    saving = false;
  }
}
