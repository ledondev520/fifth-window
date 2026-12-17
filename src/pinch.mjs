export function pinch(roles, pool) {
  function match(excluded) {
    const owners = new Map();

    function augment(role, seen) {
      for (const champion of pool) {
        if (champion.name === excluded || seen.has(champion.name) || !champion.roles.includes(role)) continue;
        seen.add(champion.name);
        if (!owners.has(champion.name) || augment(owners.get(champion.name), seen)) {
          owners.set(champion.name, role);
          return true;
        }
      }
      return false;
    }

    for (const role of roles) {
      if (!augment(role, new Set())) return null;
    }
    return Object.fromEntries([...owners].map(([name, role]) => [role, name]));
  }

  const assignment = match();
  if (assignment === null) return { feasible: false, critical: [], assignment: {} };
  const critical = pool.filter(champion => match(champion.name) === null)
    .map(champion => champion.name).sort();
  return { feasible: true, critical, assignment };
}