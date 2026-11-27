import type { JobEvent, Stage } from './generation'
import type { Clip, NPC } from './office'

const activities: Record<Clip, string> = {
  idle: 'Siaga', walk: 'Berjalan', run: 'Berlari', sit: 'Duduk',
  rise: 'Berdiri', typing: 'Mengetik', carrying: 'Membawa file', handoff: 'Serah terima file',
  talk: 'Mengobrol', think: 'Menyiapkan pekerjaan', inspect: 'Memeriksa file', operate: 'Menjalankan encoder',
  package: 'Mengemas file', coffee: 'Minum kopi', pour: 'Membuat kopi', 'cup-walk': 'Membawa kopi',
  sleep: 'Tidur', celebrate: 'Merayakan hasil', sweep: 'Menyapu', water: 'Menyiram tanaman',
  tidy: 'Merapikan meja', game: 'Bermain gim', read: 'Membaca', error: 'Menangani kegagalan',
}

export const stageOwners: Partial<Record<Stage, { id: number, label: string }>> = {
  validating: { id: 0, label: 'Validasi konfigurasi' },
  generating: { id: 1, label: 'Pembuatan file' },
  encoding: { id: 3, label: 'Encoding file' },
  verifying: { id: 4, label: 'Verifikasi file' },
}

export function staffActivity(npc: NPC) {
  return npc.clip === 'idle' && npc.motion === 'waiting' ? 'Menunggu' : activities[npc.clip]
}

export const jobProcess = (job: JobEvent) => stageOwners[job.stage]

export function durationLabel(seconds: number) {
  const whole = Math.max(0, Math.floor(seconds))
  const minutes = Math.floor(whole / 60)
  const remainder = whole % 60
  return minutes ? minutes + ' mnt ' + remainder + ' dtk' : remainder + ' dtk'
}
