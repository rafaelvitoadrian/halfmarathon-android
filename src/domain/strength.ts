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
    instructions: ['Ambil satu langkah ke depan. Pertahankan dada tegak.', 'Tekuk kedua lutut sesuai rentang nyaman, lalu dorong kaki depan untuk berdiri. Ulangi di sisi lain.'],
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
    instructions: ['Letakkan lengan bawah di lantai dan jaga siku di bawah bahu.', 'Angkat pinggul hingga badan membentuk garis lurus. Tetap bernapas dan turunkan lutut saat perlu.'],
  },
}
