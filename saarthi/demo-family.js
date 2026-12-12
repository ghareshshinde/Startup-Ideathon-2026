/* Demo data only (synthetic family). Saarthi would load this from its own API. */
export const FAMILY = {
  globe: {
    places: [
      { id: 'you', lat: 51.51, lon: -0.13, tone: 'ice' },   // London
      { id: 'parents', lat: 18.52, lon: 73.86, tone: 'gold', size: .16 }, // home
      { id: 'student', lat: 12.97, lon: 77.59, tone: 'gold', size: .14 }, // college
    ],
    arcs: [{ from: 'you', to: 'parents', height: .95, radius: .009 }, { from: 'parents', to: 'student', height: .1, radius: .006 }],
    core: { lat: 19.5, lon: 75.6, alt: .62 },
    beams: ['parents', 'student'],
  },
  members: [
    { id: 'aarav', name: 'Alex', role: 'You', city: 'London', lang: 'English', place: 'you' },
    { id: 'priya', name: 'Jordan', role: 'Spouse', city: 'London', lang: 'English', place: 'you' },
    { id: 'rajesh', name: 'Dad', role: 'David, father', city: 'home', lang: 'their language', place: 'parents' },
    { id: 'sunita', name: 'Mom', role: 'Maria, mother', city: 'home', lang: 'their language', place: 'parents' },
    { id: 'rohan', name: 'Sam', role: 'Son, student', city: 'college', lang: 'English', place: 'student' },
  ],
};
