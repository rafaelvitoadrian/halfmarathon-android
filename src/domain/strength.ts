export const strengthIds = ['squat', 'lunge', 'calf-raise', 'glute-bridge', 'plank', 'hip-abduction', 'single-leg-balance', 'hip-hinge'] as const
export type StrengthId = typeof strengthIds[number]
export const warmupIds = ['march', 'leg-swing', 'ankle-rock'] as const
export const cooldownIds = ['calf-stretch', 'quad-stretch'] as const
export type MovementId = StrengthId | typeof warmupIds[number] | typeof cooldownIds[number]

export const strengthCatalog: Record<MovementId, { name: string; instructions: [string, string]; timed?: boolean; eachSide?: boolean; dose?: string }> = {
  'hip-hinge': {
    name: 'Hip hinge',
    instructions: ['Berdiri dengan kaki selebar pinggul dan lutut sedikit ditekuk. Letakkan tangan di depan paha.', 'Dorong pinggul ke belakang sambil mencondongkan badan dengan punggung netral. Berhenti pada jangkauan nyaman, lalu berdiri dengan mengencangkan bokong.'],
  },
  'hip-abduction': {
    name: 'Angkat kaki ke samping', eachSide: true,
    instructions: ['Berdiri tegak di dekat dinding; pegang bila perlu agar seimbang.', 'Angkat satu kaki sedikit ke samping tanpa memiringkan badan. Turunkan perlahan, lalu ganti sisi.'],
  },
  'single-leg-balance': {
    name: 'Keseimbangan satu kaki', timed: true, eachSide: true, dose: '20–30 detik per sisi',
    instructions: ['Berdiri di dekat pegangan, tekuk sedikit lutut tumpuan, lalu angkat kaki lainnya.', 'Jaga panggul sejajar dan pandangan ke depan. Tahan 20–30 detik sambil bernapas, lalu ganti kaki.'],
  },
  march: {
    name: 'Jalan di tempat', dose: '60 detik',
    instructions: ['Mulai dengan jalan santai selama 3–5 menit, lalu jalan di tempat.', 'Angkat lutut bergantian setinggi nyaman sambil mengayun lengan. Naikkan ritme perlahan, tanpa melompat.'],
  },
  'leg-swing': {
    name: 'Ayunan tungkai', dose: '8–10 ayunan per sisi', eachSide: true,
    instructions: ['Berdiri di samping dinding atau pagar dan gunakan pegangan untuk seimbang.', 'Ayun satu tungkai ke depan dan belakang dengan jangkauan kecil. Jaga badan tegak dan ganti sisi tanpa mengayun paksa.'],
  },
  'ankle-rock': {
    name: 'Mobilisasi pergelangan kaki', dose: '8–10 repetisi per sisi', eachSide: true,
    instructions: ['Ambil posisi langkah pendek dengan kedua telapak menapak.', 'Gerakkan lutut depan perlahan ke arah jari kaki tanpa mengangkat tumit. Kembali dan ulangi, lalu ganti sisi.'],
  },
  'calf-stretch': {
    name: 'Peregangan betis', dose: '20–30 detik per sisi', eachSide: true, timed: true,
    instructions: ['Setelah lari, jalan santai 5–10 menit dahulu. Ambil posisi langkah dengan kaki belakang lurus dan tumit menapak.', 'Tekuk lutut depan sedikit hingga betis belakang terasa meregang ringan. Tahan tanpa memantul, lalu ganti sisi.'],
  },
  'quad-stretch': {
    name: 'Peregangan paha depan', dose: '20–30 detik per sisi', eachSide: true, timed: true,
    instructions: ['Berdiri dekat pegangan. Tekuk satu lutut dan pegang pergelangan kaki dengan tangan sisi yang sama.', 'Dekatkan tumit ke bokong sejauh nyaman, jaga kedua lutut berdekatan dan punggung netral. Tahan tanpa menarik paksa, lalu ganti sisi.'],
  },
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
