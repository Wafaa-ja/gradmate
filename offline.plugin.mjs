import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'

/**
 * Writes dist/sw.js at build time: a service worker that stores every file of the app on the first
 * visit, so the journey, parking, gate and seat still open with a weak signal at the stadium.
 * Cache first. A new build installs in the background and takes over once the app is closed.
 */
/** @returns {import('vite').Plugin} */
export function offline() {
  let publicDir = ''
  /** @param {string} dir @returns {string[]} */
  const walk = (dir) =>
    readdirSync(dir).flatMap((n) => {
      const p = join(dir, n)
      return statSync(p).isDirectory() ? walk(p) : [p]
    })
  return {
    name: 'gradmate-offline',
    apply: 'build',
    configResolved(c) {
      publicDir = resolve(c.publicDir)
    },
    generateBundle(_, bundle) {
      const hash = createHash('sha256')
      const files = ['/index.html']
      for (const [name, out] of Object.entries(bundle)) {
        // .woff is the fallback for browsers that cannot run a service worker anyway
        if (name.endsWith('.woff') || name.endsWith('.map') || name === 'index.html') continue
        files.push('/' + name)
        hash.update(name + (out.type === 'chunk' ? out.code : ''))
      }
      for (const p of walk(publicDir)) {
        if (p.endsWith('.md')) continue
        files.push('/' + relative(publicDir, p).replace(/\\/g, '/'))
        hash.update(readFileSync(p))
      }
      hash.update(readFileSync('index.html'))
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: worker(`gradmate-${hash.digest('hex').slice(0, 10)}`, files) })
    },
  }
}

const worker = (cache, files) => `const CACHE = ${JSON.stringify(cache)}
const FILES = ${JSON.stringify(files)}

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))))
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('gradmate-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return
  const key = e.request.mode === 'navigate' ? '/index.html' : url.pathname
  e.respondWith(
    caches.open(CACHE).then(async (c) => (await c.match(key, { ignoreVary: true })) ?? fetch(e.request)),
  )
})
`
