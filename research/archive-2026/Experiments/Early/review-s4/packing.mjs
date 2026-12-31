// Version 1 stores one row per bag, item or indivisible lot, in manifest order.
function check(condition, message) {
  if (!condition) throw new Error(message);
}

const text = value => typeof value === "string" && value.trim().length > 0;

function validate(list) {
  check(list?.version === 1 && Array.isArray(list.items), "Expected version 1 and items");
  const byId = new Map();
  for (const row of list.items) {
    check(text(row?.id) && row.id === row.id.trim(), "Invalid ID");
    const { id, name, kind, place, home, qty, unit } = row;
    check(!byId.has(id), `Duplicate ID: ${id}`);
    check(text(name) && (home === undefined || text(home)), `Invalid label: ${id}`);
    check(kind === "bag" || kind === "item", `Invalid kind: ${id}`);
    check(place === null ? kind === "bag" : text(place), `Invalid place: ${id}`);
    const count = unit === "pc" && Number.isSafeInteger(qty) && qty > 0;
    const length = unit === "m" && Number.isFinite(qty) && qty > 0;
    check(kind === "bag" ? count && qty === 1 : count || length, `Invalid quantity or unit: ${id}`);
    byId.set(id, row);
  }

  // Check all parent chains, including cycles unreachable from a top-level bag.
  const verified = new Set();
  for (const row of list.items) {
    const path = new Set();
    let current = row;
    while (!verified.has(current.id)) {
      check(!path.has(current.id), `Circular placement: ${current.id}`);
      path.add(current.id);
      if (current.place === null) break;
      const parent = byId.get(current.place);
      check(parent?.kind === "bag", `Unknown or non-bag parent: ${current.place}`);
      current = parent;
    }
    for (const id of path) verified.add(id);
  }
  return list;
}

export function importList(json) {
  return validate(JSON.parse(json));
}

export function exportList(list) {
  return JSON.stringify(validate(list), null, 2) + "\n";
}
