import * as THREE from 'three'

/**
 * Procedural canvas textures for the locker hallway (no image assets needed).
 * Everything is drawn once and cached.
 */
const FONT = "'IBM Plex Sans Arabic', system-ui, sans-serif"

function canvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return [c, c.getContext('2d')!] as const
}

function tex(c: HTMLCanvasElement, repeat?: [number, number]) {
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(repeat[0], repeat[1])
  }
  return t
}

function noise(ctx: CanvasRenderingContext2D, w: number, h: number, amount: number, n = 9000) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * amount
    ctx.fillStyle = Math.random() < 0.5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`
    ctx.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 1.5, 1)
  }
}

/** Seeded scratches and scuffs: the locker has had a few owners. */
function scuffs(ctx: CanvasRenderingContext2D, w: number, h: number, count: number) {
  ctx.lineCap = 'round'
  for (let i = 0; i < count; i++) {
    const x = Math.random() * w
    const y = Math.random() * h
    const l = 6 + Math.random() * 28
    const a = Math.random() * Math.PI
    ctx.strokeStyle = `rgba(255,255,255,${0.05 + Math.random() * 0.12})`
    ctx.lineWidth = 0.6 + Math.random()
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l)
    ctx.stroke()
  }
}

const cache = new Map<string, THREE.Texture>()
function cached(key: string, make: () => THREE.Texture) {
  let t = cache.get(key)
  if (!t) {
    t = make()
    cache.set(key, t)
  }
  return t
}

export const LOCKER_BLUE = '#2F87B3'

/** Front of a locker door: painted steel, two louvre groups, a number plate. */
export function lockerFront(label: string | null, tone = 0) {
  return cached(`front:${label}:${tone}`, () => {
    const W = 256
    const H = 1024
    const [c, ctx] = canvas(W, H)
    const base = new THREE.Color(LOCKER_BLUE).offsetHSL(0, 0, tone * 0.03)
    const g = ctx.createLinearGradient(0, 0, W, H)
    g.addColorStop(0, `#${base.clone().offsetHSL(0, 0, 0.05).getHexString()}`)
    g.addColorStop(1, `#${base.clone().offsetHSL(0, 0, -0.05).getHexString()}`)
    ctx.fillStyle = g
    ctx.fillRect(0, 0, W, H)
    noise(ctx, W, H, 0.05)
    scuffs(ctx, W, H, 26)
    // pressed edge
    ctx.strokeStyle = 'rgba(0,0,0,0.28)'
    ctx.lineWidth = 6
    ctx.strokeRect(3, 3, W - 6, H - 6)
    ctx.strokeStyle = 'rgba(255,255,255,0.18)'
    ctx.lineWidth = 2
    ctx.strokeRect(10, 10, W - 20, H - 20)
    // louvres
    const louvres = (y0: number) => {
      for (let i = 0; i < 6; i++) {
        const y = y0 + i * 22
        ctx.fillStyle = 'rgba(6,20,30,0.85)'
        roundRect(ctx, 64, y, W - 128, 9, 4)
        ctx.fill()
        ctx.fillStyle = 'rgba(255,255,255,0.35)'
        ctx.fillRect(66, y + 10, W - 132, 2)
      }
    }
    louvres(60)
    louvres(H - 210)
    // number plate
    ctx.fillStyle = '#C9CED3'
    roundRect(ctx, W / 2 - 46, 220, 92, 44, 6)
    ctx.fill()
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'
    ctx.lineWidth = 2
    ctx.stroke()
    if (label) {
      ctx.fillStyle = '#2B2F33'
      ctx.font = `700 30px ${FONT}`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(label, W / 2, 243)
    }
    return tex(c)
  })
}

/** Inside of the locker: darker, scuffed paint. */
export function lockerInner() {
  return cached('inner', () => {
    const [c, ctx] = canvas(256, 512)
    ctx.fillStyle = '#245F7E'
    ctx.fillRect(0, 0, 256, 512)
    noise(ctx, 256, 512, 0.06)
    scuffs(ctx, 256, 512, 40)
    return tex(c)
  })
}

/** Classic school VCT floor tiles with speckle. */
export function floorTiles() {
  return cached('floor', () => {
    const S = 256
    const [c, ctx] = canvas(S, S)
    const half = S / 2
    const cols = ['#EDE6D6', '#BFB59E']
    for (let i = 0; i < 2; i++)
      for (let j = 0; j < 2; j++) {
        ctx.fillStyle = cols[(i + j) % 2]
        ctx.fillRect(i * half, j * half, half, half)
      }
    noise(ctx, S, S, 0.12, 6000)
    ctx.strokeStyle = 'rgba(0,0,0,0.12)'
    ctx.lineWidth = 1.5
    for (let k = 0; k <= 2; k++) {
      ctx.beginPath()
      ctx.moveTo(k * half, 0)
      ctx.lineTo(k * half, S)
      ctx.moveTo(0, k * half)
      ctx.lineTo(S, k * half)
      ctx.stroke()
    }
    return tex(c, [16, 6])
  })
}

/** Painted cinderblock wall with a KFUPM-green stripe band. */
export function wallBlocks() {
  return cached('wall', () => {
    const W = 512
    const H = 256
    const [c, ctx] = canvas(W, H)
    ctx.fillStyle = '#EEE5D1'
    ctx.fillRect(0, 0, W, H)
    noise(ctx, W, H, 0.05, 7000)
    ctx.strokeStyle = 'rgba(120,100,70,0.22)'
    ctx.lineWidth = 2
    const bh = 64
    for (let r = 0; r < H / bh; r++) {
      const y = r * bh
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.lineTo(W, y)
      ctx.stroke()
      const off = r % 2 ? 64 : 0
      for (let x = off; x < W; x += 128) {
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.lineTo(x, y + bh)
        ctx.stroke()
      }
    }
    return tex(c, [6, 2])
  })
}

/** "Class of 57" banner above the lockers. */
export function banner(lang: 'ar' | 'en') {
  return cached(`banner:${lang}`, () => {
    const [c, ctx] = canvas(1024, 160)
    ctx.fillStyle = '#115F66'
    ctx.fillRect(0, 0, 1024, 160)
    ctx.fillStyle = '#F0BA4F'
    ctx.fillRect(0, 0, 1024, 10)
    ctx.fillRect(0, 150, 1024, 10)
    ctx.fillStyle = '#FFFFFF'
    ctx.font = `700 74px ${FONT}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(lang === 'ar' ? 'الدفعة 57 ✦ CLASS OF 57' : 'CLASS OF 57 ✦ الدفعة 57', 512, 84)
    return tex(c)
  })
}

/** Linen-textured envelope paper, optionally with the guest's name hand-written. */
export function envelopePaper(color: string, name: string | null, ink: string) {
  return cached(`env:${color}:${name}:${ink}`, () => {
    const W = 512
    const H = 352
    const [c, ctx] = canvas(W, H)
    ctx.fillStyle = color
    ctx.fillRect(0, 0, W, H)
    // linen weave
    ctx.globalAlpha = 0.09
    for (let x = 0; x < W; x += 3) {
      ctx.fillStyle = x % 6 ? '#000' : '#fff'
      ctx.fillRect(x, 0, 1, H)
    }
    for (let y = 0; y < H; y += 3) {
      ctx.fillStyle = y % 6 ? '#000' : '#fff'
      ctx.fillRect(0, y, W, 1)
    }
    ctx.globalAlpha = 1
    noise(ctx, W, H, 0.05, 4000)
    // the folds that make it an envelope: two side flaps, the bottom flap over them, a paper edge
    ctx.fillStyle = 'rgba(0, 0, 0, 0.07)'
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(W / 2, H * 0.52)
    ctx.lineTo(0, H)
    ctx.moveTo(W, 0)
    ctx.lineTo(W / 2, H * 0.52)
    ctx.lineTo(W, H)
    ctx.fill()
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.32)'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.moveTo(0, H)
    ctx.lineTo(W / 2, H * 0.46)
    ctx.lineTo(W, H)
    ctx.stroke()
    ctx.lineWidth = 10
    ctx.strokeRect(0, 0, W, H)
    if (name) {
      ctx.save()
      ctx.translate(W / 2, H * 0.68) // above the basket's lip
      ctx.transform(1, 0, -0.18, 1, 0, 0) // a hand-written slant
      ctx.fillStyle = ink
      ctx.font = `600 ${name.length > 14 ? 34 : 44}px ${FONT}`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(name, 0, 0)
      ctx.restore()
      ctx.strokeStyle = ink
      ctx.globalAlpha = 0.5
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(W * 0.22, H * 0.77)
      ctx.lineTo(W * 0.78, H * 0.77)
      ctx.stroke()
      ctx.globalAlpha = 1
    }
    return tex(c)
  })
}

/** A sticky note with a hand-written line. */
export function stickyNote(text: string) {
  return cached(`note:${text}`, () => {
    const [c, ctx] = canvas(256, 256)
    ctx.fillStyle = '#F6E27A'
    ctx.fillRect(0, 0, 256, 256)
    noise(ctx, 256, 256, 0.05, 2000)
    ctx.fillStyle = 'rgba(0,0,0,0.08)'
    ctx.fillRect(0, 0, 256, 30)
    ctx.save()
    ctx.translate(128, 140)
    ctx.rotate(-0.05)
    ctx.fillStyle = '#23324A'
    ctx.font = `600 40px ${FONT}`
    ctx.textAlign = 'center'
    const lines = text.split('\n')
    lines.forEach((l, i) => ctx.fillText(l, 0, (i - (lines.length - 1) / 2) * 50))
    ctx.restore()
    return tex(c)
  })
}

/** Felt pennant with "57". */
export function pennant() {
  return cached('pennant', () => {
    const [c, ctx] = canvas(512, 192)
    ctx.fillStyle = '#009767'
    ctx.fillRect(0, 0, 512, 192)
    noise(ctx, 512, 192, 0.08, 3000)
    ctx.fillStyle = '#F0BA4F'
    ctx.font = `800 110px ${FONT}`
    ctx.textBaseline = 'middle'
    ctx.fillText('57', 70, 100)
    ctx.fillStyle = '#FFFFFF'
    ctx.font = `700 34px ${FONT}`
    ctx.fillText('KFUPM', 240, 100)
    return tex(c)
  })
}

/** Soft radial glow sprite (dust motes, sparkles). */
export function glowSprite() {
  return cached('glow', () => {
    const [c, ctx] = canvas(64, 64)
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
    g.addColorStop(0, 'rgba(255,255,255,1)')
    g.addColorStop(0.35, 'rgba(255,240,210,0.5)')
    g.addColorStop(1, 'rgba(255,240,210,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 64, 64)
    return tex(c)
  })
}

/** Vertical light-shaft gradient (the "afternoon sun through the window" beam). */
export function shaftGradient() {
  return cached('shaft', () => {
    const [c, ctx] = canvas(64, 256)
    const g = ctx.createLinearGradient(0, 0, 0, 256)
    g.addColorStop(0, 'rgba(255,226,170,0.55)')
    g.addColorStop(1, 'rgba(255,226,170,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 64, 256)
    const h = ctx.createLinearGradient(0, 0, 64, 0)
    h.addColorStop(0, 'rgba(0,0,0,1)')
    h.addColorStop(0.5, 'rgba(0,0,0,0)')
    h.addColorStop(1, 'rgba(0,0,0,1)')
    ctx.globalCompositeOperation = 'destination-out'
    ctx.fillStyle = h
    ctx.fillRect(0, 0, 64, 256)
    return tex(c)
  })
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

/** Mirror: cool silver with soft diagonal reflection streaks (reads as glass without an env map). */
export function mirrorGlass() {
  return cached('mirror', () => {
    const [c, ctx] = canvas(256, 256)
    const g = ctx.createLinearGradient(0, 0, 256, 256)
    g.addColorStop(0, '#9FB4BE')
    g.addColorStop(0.45, '#E6EEF1')
    g.addColorStop(0.55, '#C6D4DA')
    g.addColorStop(1, '#7E939D')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 256, 256)
    ctx.globalAlpha = 0.5
    ctx.fillStyle = '#FFFFFF'
    ctx.beginPath()
    ctx.moveTo(40, 256)
    ctx.lineTo(110, 256)
    ctx.lineTo(256, 110)
    ctx.lineTo(256, 60)
    ctx.closePath()
    ctx.fill()
    ctx.globalAlpha = 0.25
    ctx.beginPath()
    ctx.moveTo(0, 170)
    ctx.lineTo(0, 140)
    ctx.lineTo(140, 0)
    ctx.lineTo(160, 0)
    ctx.closePath()
    ctx.fill()
    return tex(c)
  })
}
