/* Demo data only (synthetic family). Saarthi would load this from its own API. */
export const FAMILY = {
  globe: {
    places: [
      { id: 'you', lat: 43.65, lon: -79.38, tone: 'ice' },   // Toronto
      { id: 'parents', lat: 18.52, lon: 73.86, tone: 'gold', size: .16 }, // Pune
      { id: 'student', lat: 12.97, lon: 77.59, tone: 'gold', size: .14 }, // Bengaluru
    ],
    arcs: [{ from: 'you', to: 'parents', height: .95, radius: .009 }, { from: 'parents', to: 'student', height: .1, radius: .006 }],
    core: { lat: 19.5, lon: 75.6, alt: .62 },
    beams: ['parents', 'student'],
  },
  members: [
    { id: 'aarav', name: 'Aarav', role: 'You', city: 'Toronto', lang: 'English', place: 'you' },
    { id: 'priya', name: 'Priya', role: 'Spouse', city: 'Toronto', lang: 'English', place: 'you' },
    { id: 'rajesh', name: 'Papa', role: 'Rajesh, father', city: 'Pune', lang: 'Hindi', place: 'parents' },
    { id: 'sunita', name: 'Mummy', role: 'Sunita, mother', city: 'Pune', lang: 'Hindi', place: 'parents' },
    { id: 'rohan', name: 'Rohan', role: 'Son, student', city: 'Bengaluru', lang: 'English', place: 'student' },
  ],
};
