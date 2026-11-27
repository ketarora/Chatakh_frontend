// Colour families used by search: typing "red" also finds maroon/laal,
// "peacock" finds teal, and so on. Every typed word must match its family.
export const COLOR_FAMILIES = [
  { colour: "Orange", keys: ["orange", "kesar", "saffron"] },
  { colour: "White", keys: ["white", "ivory"] },
  { colour: "Red", keys: ["red", "maroon", "laal"] },
  { colour: "Royal Blue", keys: ["blue", "neel", "navy", "royal"] },
  { colour: "Yellow", keys: ["yellow", "haldi", "peela", "mustard"] },
  { colour: "Green", keys: ["green", "hara"] },
  { colour: "Grey", keys: ["grey", "gray", "silver"] },
  { colour: "Purple", keys: ["purple", "jamuni", "violet"] },
  { colour: "Peacock Green", keys: ["peacock", "mor", "teal"] },
];

export const expandQuery = (q) => {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  return words.map((w) => {
    for (const n of COLOR_FAMILIES) {
      const family = [n.colour.toLowerCase(), ...n.keys];
      if (family.includes(w)) return family;
    }
    return [w];
  });
};
