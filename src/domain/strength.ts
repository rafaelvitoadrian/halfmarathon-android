export const strengthIds = ['squat', 'lunge', 'calf-raise', 'glute-bridge', 'plank'] as const
export type StrengthId = typeof strengthIds[number]

export const strengthCatalog: Record<StrengthId, { name: string; instructions: [string, string]; timed?: boolean; eachSide?: boolean }> = {
  squat: {
    name: 'Squat',
    instructions: ['Berdiri dengan kaki selebar bahu dan telapak menapak.', 'Dorong pinggul ke belakang, lalu berdiri kembali. Arahkan lutut searah jari kaki.'],
  },
  lunge: {
    name: 'Lunge',
    eachSide: true,
    instructions: ['Ambil satu langkah ke depan dan pertahankan posisi kaki sepanjang set.', 'Turunkan lutut belakang sambil menjaga dada tegak. Dorong lewat telapak kaki depan untuk naik, lalu ganti sisi setelah satu set.'],
  },
  'calf-raise': {
    name: 'Calf raise',
    instructions: ['Berdiri tegak dengan kaki selebar pinggul. Pegang dinding bila perlu.', 'Angkat tumit perlahan, tahan sejenak, lalu turunkan dengan terkendali.'],
  },
  'glute-bridge': {
    name: 'Glute bridge',
    instructions: ['Berbaring dengan lutut tertekuk dan kedua telapak kaki menapak.', 'Kencangkan bokong, angkat pinggul hingga sejajar dengan bahu dan lutut, lalu turunkan perlahan.'],
  },
  plank: {
    name: 'Plank',
    timed: true,
    instructions: ['Letakkan lengan bawah di lantai dan jaga siku di bawah bahu.', 'Jaga kepala, pinggul, dan tumit segaris sambil tetap bernapas. Turunkan lutut jika posisi mulai goyah.'],
  },
}
