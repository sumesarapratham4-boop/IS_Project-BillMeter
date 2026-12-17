import express from 'express'
import path from 'path'
import fs from 'fs'
import { fileURLToPath } from 'url'
import { openDb } from './db.js'
import { seedIfEmpty } from './seed.js'
import routes from './routes.js'
const dir = path.dirname(fileURLToPath(import.meta.url))
await openDb()
await seedIfEmpty()
const app = express()
app.set('trust proxy', 1)
app.use(express.json({ limit: '100kb' }))
app.use((q, s, n) => { s.set({ 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin' }); n() })
app.use('/api', routes)
app.use('/api', (q, s) => s.status(404).json({ error: 'Not found' }))
const dist = path.join(dir, '../dist')
if (fs.existsSync(dist)) { app.use(express.static(dist)); app.get('*', (q, s) => s.sendFile(path.join(dist, 'index.html'))) }
app.use((e, q, s, n) => { console.error(e); s.status(500).json({ error: 'Something went wrong' }) })
const PORT = process.env.PORT || 3001
app.listen(PORT, () => console.log(`BillMeter running on http://localhost:${PORT}`))
