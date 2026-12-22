import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { motion } from 'framer-motion'
import { useLens, useSystemDark } from '../components/Sky'
import { cardMotion, staggerMotion } from '../animation'
import './welcome.css'

export default function Welcome({ reduced }: { reduced: boolean }) {
  const dark = useSystemDark()
  const lens = useRef<HTMLDivElement>(null)
  const glass = useLens(dark, lens)

  return <main className="welcome" data-sky={dark ? 'night' : 'day'} data-glass={glass}>
    <div className="sky" aria-hidden="true" />
    <div className="welcome-content">
      <div className="welcome-brand"><img className="tempo-mark" src="/ikon-192.png" width="36" height="36" alt=""/>tempo</div>
      <div className="constellation" aria-hidden="true">
        <div className="lens" ref={lens}>
          <img className="trainer" src="/welcome/shoe.webp" fetchPriority="high" alt="" />
        </div>
        <motion.div initial="initial" animate="enter" variants={reduced ? undefined : staggerMotion}>
          {['watch', 'flag', 'medal'].map(name => <motion.div key={name} variants={reduced ? undefined : cardMotion} className={'satellite ' + name}>
            <img src={'/welcome/' + name + '.webp'} alt="" />
          </motion.div>)}
        </motion.div>
        <i className="drop drop-a" /><i className="drop drop-b" /><i className="drop drop-c" />
      </div>
      <div className="welcome-copy">
        <h1>Menuju 21,1 km<br />pertamamu</h1>
        <p>Jadwal latihanmu disesuaikan dengan waktu 5 km dan hari pilihanmu.</p>
      </div>
      <nav className="welcome-actions" aria-label="Mulai dengan Tempo">
        <Link to="/onboarding" replace className="start-plan">Buat program latihan <ArrowRight size={21} aria-hidden="true" /></Link>
        <Link to="/" replace className="see-demo">Lihat contoh program</Link>
      </nav>
    </div>
  </main>
}
