/** Common pasture sheep-unit conversion. Not an official legal total. */
export const SPECIES = [
  { id: "horse", label: "Адуу", bog: 7, track: true },
  { id: "cattle", label: "Үхэр", bog: 6, track: false },
  { id: "camel", label: "Тэмээ", bog: 5, track: true },
  { id: "sheep", label: "Хонь", bog: 1, track: false },
  { id: "goat", label: "Ямаа", bog: 1, track: false }
];

export const EVENT_TYPES = [
  { id: "birth", label: "Төл гарсан", sign: 1 },
  { id: "sold", label: "Зарсан", sign: -1 },
  { id: "eaten", label: "Идсэн", sign: -1 },
  { id: "died", label: "Хороосон", sign: -1 },
  { id: "lost", label: "Алдагдсан / хулгайдсан", sign: -1 }
];

export function emptyCounts() {
  return { horse: 0, cattle: 0, camel: 0, sheep: 0, goat: 0 };
}

export function speciesById(id) {
  return SPECIES.find((item) => item.id === id) || SPECIES[0];
}

export function eventById(id) {
  return EVENT_TYPES.find((item) => item.id === id) || EVENT_TYPES[0];
}

export function bogTotal(counts) {
  return SPECIES.reduce((sum, item) => sum + (Number(counts?.[item.id]) || 0) * item.bog, 0);
}

export function headTotal(counts) {
  return SPECIES.reduce((sum, item) => sum + (Number(counts?.[item.id]) || 0), 0);
}

export const HERD_TYPES = [
  { id: "horse", label: "Адуу" },
  { id: "camel", label: "Тэмээ" },
  { id: "cattle", label: "Үхэр" },
  { id: "flock", label: "Хонь, ямаа" }
];

export function herdTypeById(id) {
  return HERD_TYPES.find((item) => item.id === id) || HERD_TYPES[0];
}

function toHerdSpecies(id) {
  if (id === "camel") return "camel";
  if (id === "cattle") return "cattle";
  if (id === "sheep" || id === "goat" || id === "flock") return "flock";
  return "horse";
}

function asMember(animal) {
  return {
    id: animal.id,
    name: animal.name || "",
    color: animal.color || "",
    brand: animal.brand || "",
    tag: animal.tag || "",
    photoData: animal.photoData || ""
  };
}

/** Move old per-animal collars onto one herd per tracker. Profiles stay, without their own GPS. */
export function migrateToHerds(raw) {
  const data = raw && typeof raw === "object" ? raw : {};
  const counts = { ...emptyCounts(), ...(data.counts || {}) };
  const events = Array.isArray(data.events) ? data.events : [];
  const spots = Array.isArray(data.spots) ? data.spots : [];
  const phone = data.phone || null;
  if (Array.isArray(data.herds)) {
    return {
      counts,
      events,
      spots,
      phone,
      herds: data.herds.map((herd) => ({
        id: herd.id,
        name: herd.name || "Сүрэг",
        species: toHerdSpecies(herd.species),
        count: Number(herd.count) || 0,
        trackerId: String(herd.trackerId || "").replace(/^#/, ""),
        note: herd.note || "",
        photoData: herd.photoData || "",
        animals: (herd.animals || []).map(asMember)
      })),
      positions: (data.positions || []).map((item) => ({ ...item, herdId: item.herdId || null }))
    };
  }
  const animals = Array.isArray(data.animals) ? data.animals : [];
  const positions = Array.isArray(data.positions) ? data.positions : [];
  const herds = [];
  const animalToHerd = {};
  const grouped = new Map();
  const loose = [];
  for (const animal of animals) {
    const trackerId = String(animal.trackerId || "").replace(/^#/, "");
    if (trackerId) {
      if (!grouped.has(trackerId)) grouped.set(trackerId, []);
      grouped.get(trackerId).push(animal);
    } else {
      loose.push(animal);
    }
  }
  for (const [trackerId, group] of grouped) {
    const id = `h_${trackerId}`;
    herds.push({
      id,
      name: group[0].name ? `${group[0].name} сүрэг` : `Сүрэг ${trackerId}`,
      species: toHerdSpecies(group[0].species),
      count: 0,
      trackerId,
      note: "Хуучин бүртгэл. Нэг хүзүүвч, нэг сүрэг.",
      photoData: "",
      animals: group.map(asMember)
    });
    for (const animal of group) animalToHerd[animal.id] = id;
  }
  for (const animal of loose) {
    const hadPosition = positions.some((item) => item.animalId === animal.id);
    if (!hadPosition) {
      const species = toHerdSpecies(animal.species);
      let bucket = herds.find((herd) => herd.species === species && !herd.trackerId && herd.note === "GPS-гүй мал");
      if (!bucket) {
        bucket = {
          id: `h_loose_${species}`,
          name: "GPS-гүй мал",
          species,
          count: 0,
          trackerId: "",
          note: "GPS-гүй мал",
          photoData: "",
          animals: []
        };
        herds.push(bucket);
      }
      bucket.animals.push(asMember(animal));
      continue;
    }
    const id = `h_${animal.id}`;
    herds.push({
      id,
      name: animal.name ? `${animal.name} сүрэг` : "Сүрэг",
      species: toHerdSpecies(animal.species),
      count: 0,
      trackerId: "",
      note: "Хуучин байршлаас",
      photoData: "",
      animals: [asMember(animal)]
    });
    animalToHerd[animal.id] = id;
  }
  return {
    counts,
    events,
    spots,
    phone,
    herds,
    positions: positions
      .map((item) => ({ ...item, herdId: item.herdId || animalToHerd[item.animalId] || null }))
      .filter((item) => item.herdId)
  };
}

export function compareHerds(counts, herds) {
  const rows = [
    { id: "horse", label: "Адуу", registry: Number(counts.horse) || 0 },
    { id: "camel", label: "Тэмээ", registry: Number(counts.camel) || 0 },
    { id: "cattle", label: "Үхэр", registry: Number(counts.cattle) || 0 },
    { id: "flock", label: "Хонь, ямаа", registry: (Number(counts.sheep) || 0) + (Number(counts.goat) || 0) }
  ];
  return rows.map((row) => {
    const mine = (herds || []).filter((herd) => herd.species === row.id);
    const sum = mine.reduce((total, herd) => total + (Number(herd.count) || 0), 0);
    return {
      ...row,
      sum,
      herdCount: mine.length,
      mismatch: mine.length > 0 && sum > 0 && sum !== row.registry
    };
  });
}

export function clampCount(value) {
  const n = Math.round(Number(value) || 0);
  return n < 0 ? 0 : n;
}

export function withCount(counts, species, value) {
  return { ...emptyCounts(), ...counts, [species]: clampCount(value) };
}
