import { useState, type FormEvent } from 'react'
import { ChevronDown, RotateCcw, Save, SlidersHorizontal } from 'lucide-react'
import { defaultTraining, ruleSpecs, trainingRules, trainingSchema, type RuleKey, type TrainingConfig } from '../domain/config'
import { clock, dayNames, parseClock } from '../domain/date'
import { profileSchema, type Profile } from '../domain/model'
import { strengthCatalog, strengthIds } from '../domain/strength'
import { SectionTitle } from './ui'

const groups: { title: string; keys: RuleKey[] }[] = [
  { title: 'Jadwal dan volume', keys: ['baseDays', 'initialVolume', 'maxVolume', 'growth', 'recoveryEvery', 'recoveryDrop'] },
  { title: 'Fase dan long run', keys: ['baseShare', 'buildShare', 'firstLong', 'baseLong', 'buildLong', 'peakLong', 'peakLead', 'taperWeeks', 'taperFirst', 'taperLast'] },
  { title: 'Interval, tes, dan adaptasi', keys: ['baseRunStart', 'baseRunEnd', 'baseWalk', 'retestEvery', 'repeatAfter', 'rewindAfter', 'painDrop'] },
  { title: 'Zona pace', keys: ['easyFast', 'easySlow', 'raceFast', 'raceSlow', 'tempoFast', 'tempoSlow', 'stridesFast', 'stridesSlow'] },
  { title: 'Latihan kekuatan', keys: ['strengthCount', 'strengthMinutes', 'strengthSets', 'strengthReps', 'plankSeconds'] },
]

export function TrainingSettings({ profile, training, onSave, notice, saving }: {
  profile: Profile; training: TrainingConfig; onSave: (profile: Profile, training: TrainingConfig) => void; notice: string; saving: boolean
}) {
  const [draft, setDraft] = useState(training)
  const [revision, setRevision] = useState(0)
  const [error, setError] = useState('')
  const [longDay, setLongDay] = useState(profile.longDay)
  const rules = trainingRules(draft)

  function resetOptions() {
    setDraft(defaultTraining)
    setRevision(value => value + 1)
    setError('')
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const value = (key: string) => String(fields.get(key) ?? '')
    const profileResult = profileSchema.safeParse({
      name: value('nama'), start: value('mulai'), race: value('race'), fiveK: parseClock(value('lima-km')),
      cot: parseClock(value('cot')), days: Number(value('hari')), longDay,
    })
    if (!profileResult.success) {
      setError('Periksa nama, tanggal mulai dan race, waktu 5 km, atau batas waktu finis.')
      return
    }
    const ruleValues = Object.fromEntries(groups.flatMap(group => group.keys).map(key => {
      const raw = value(key)
      return [key, raw.trim() ? Number(raw) : NaN]
    }))
    const parsed = trainingSchema.safeParse({ ...draft, rules: ruleValues, runWeekdays: draft.runWeekdays.filter(day => day !== longDay) })
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Periksa nilai pengaturan latihan.')
      return
    }
    const maxRegular = Math.max(profileResult.data.days, ruleValues.baseDays) - 1
    if (parsed.data.runWeekdays.length > maxRegular) {
      setError('Pilih maksimal ' + maxRegular + ' hari lari tambahan selain hari long run.')
      return
    }
    setError('')
    setDraft(parsed.data)
    onSave(profileResult.data, parsed.data)
  }

  return <section className="panel settings-card training-settings" id="konfigurasi">
    <SectionTitle title="Konfigurasi program" note="Sesuaikan profil dan jadwal. Riwayat lari tetap tersimpan."><span className="metric-icon"><SlidersHorizontal size={19} /></span></SectionTitle>
    <form noValidate onSubmit={submit}>
      <div className="form-grid configuration-profile">
        <label className="field">Nama<input name="nama" maxLength={60} defaultValue={profile.name} /></label>
        <label className="field">Tanggal mulai<input name="mulai" type="date" defaultValue={profile.start} /></label>
        <label className="field">Tanggal race<input name="race" type="date" defaultValue={profile.race} /></label>
        <label className="field">Waktu 5 km (MM:DD)<input name="lima-km" defaultValue={clock(profile.fiveK)} /></label>
        <label className="field">Cut-off time (JJ:MM:DD)<input name="cot" defaultValue={clock(profile.cot, true)} /></label>
        <label className="field">Hari lari per minggu<select name="hari" defaultValue={profile.days}><option value={3}>3 hari</option><option value={4}>4 hari</option></select></label>
        <label className="field">Hari long run<select value={longDay} onChange={event => setLongDay(Number(event.target.value))}>
          {dayNames.map((day, index) => <option value={index} key={day}>{day}</option>)}
        </select></label>
      </div>
      <div className="training-groups">
        {groups.map(group => <details key={group.title}>
          <summary>{group.title}<ChevronDown size={17} /></summary>
          <div className="configuration-content">
            {group.title === 'Zona pace' && <p className="field-hint">Tambahan detik per km terhadap pace tes 5 km terakhir. Nilai negatif berarti lebih cepat.</p>}
            <div key={revision} className="form-grid">
              {group.keys.map(key => {
                const [label, , min, max, step] = ruleSpecs[key]
                return <label key={key} className="field">{label}<input name={key} type="number" required min={min} max={max} step={step} defaultValue={rules[key]} /></label>
              })}
            </div>
            {group.title === 'Jadwal dan volume' && <DayPicker label="Hari lari tambahan" hint="Kosongkan untuk jadwal otomatis." disabledDay={longDay}
              days={draft.runWeekdays} onChange={days => setDraft(current => ({ ...current, runWeekdays: days }))} />}
            {group.title === 'Interval, tes, dan adaptasi' && <div className="checkbox-group">
              <label><input type="checkbox" checked={draft.quality} onChange={event => setDraft(current => ({ ...current, quality: event.target.checked }))} /> Jadwalkan tempo, strides, dan segmen pace race</label>
              <label><input type="checkbox" checked={draft.retests} onChange={event => setDraft(current => ({ ...current, retests: event.target.checked }))} /> Jadwalkan tes ulang 5 km otomatis</label>
            </div>}
            {group.title === 'Latihan kekuatan' && <>
              <DayPicker label="Hari kekuatan pilihan" hint="Kosongkan untuk memakai hari luang otomatis." days={draft.strengthWeekdays}
                onChange={days => setDraft(current => ({ ...current, strengthWeekdays: days }))} />
              <fieldset className="config-choices"><legend>Gerakan yang dijadwalkan</legend>
                <div>{strengthIds.map(exercise => <label key={exercise}>
                  <input type="checkbox" checked={draft.exercises.includes(exercise)} onChange={event => {
                    const checked = event.target.checked
                    setDraft(current => ({
                      ...current, exercises: strengthIds.filter(id => id === exercise ? checked : current.exercises.includes(id)),
                    }))
                  }} />{strengthCatalog[exercise].name}
                </label>)}</div>
              </fieldset>
              <div className="checkbox-group"><label><input type="checkbox" checked={draft.strengthMotion} onChange={event => setDraft(current => ({ ...current, strengthMotion: event.target.checked }))} /> Putar peragaan otomatis saat panduan dibuka</label></div>
            </>}
          </div>
        </details>)}
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      {notice && !error && <p className="field-hint" role="status">{notice}</p>}
      <div className="form-actions">
        <button className="button primary small" type="submit" disabled={saving}><Save size={16} /> {saving ? 'Menyimpan…' : 'Simpan konfigurasi'}</button>
        <button className="button secondary small" type="button" onClick={resetOptions}><RotateCcw size={15} /> Kembalikan aturan bawaan</button>
      </div>
    </form>
  </section>
}

function DayPicker({ label, hint, days, onChange, disabledDay }: {
  label: string; hint: string; days: number[]; onChange: (days: number[]) => void; disabledDay?: number
}) {
  return <fieldset className="config-choices">
    <legend>{label}</legend>
    <p className="field-hint">{hint}</p>
    <div>{dayNames.map((day, index) => <label key={day}>
      <input type="checkbox" disabled={disabledDay === index} checked={days.includes(index) && disabledDay !== index} onChange={event => onChange(
        event.target.checked ? [...days, index].sort((a, b) => a - b) : days.filter(item => item !== index),
      )} />{day}
    </label>)}</div>
  </fieldset>
}
