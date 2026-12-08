/**
 * KFUPM 3D graduate character builder for Three.js (provided design), typed for this app.
 *
 *   const player = createKFUPMGraduate(THREE, { gender: 'male', college: 'computing' })
 *
 * Additions for the map: `ring: false` skips the built-in base ring (the map draws its own), and the
 * arm groups are named 'arm-l' / 'arm-r' so the walk cycle can swing them.
 */
import type * as ThreeNS from 'three'
import type { CollegeCode } from '../data/types'

export const KFUPM_COLLEGE_COLORS = {
  computing: 0xc0c6ce, // كلية الحوسبة والرياضيات - Silver
  design: 0x7c4d35, // كلية التصميم والبيئة العمرانية - Brown
  engineering: 0xf06c18, // كلية الهندسة والفيزياء - Bright Orange
  business: 0x163d7a, // كلية الأعمال - Deep Blue
  chemicals: 0xe8b028, // كلية الكيميائيات والمواد - Golden Yellow
  petroleum: 0xb84723, // كلية هندسة البترول وعلوم الأرض - Burnt Copper/Maroon
} as const

export type KFUPMCollege = keyof typeof KFUPM_COLLEGE_COLORS

/** App college codes → builder college keys. */
export const COLLEGE_KEY: Record<CollegeCode, KFUPMCollege> = {
  CCM: 'computing',
  CDB: 'design',
  CEP: 'engineering',
  KBS: 'business',
  CCH: 'chemicals',
  CPG: 'petroleum',
}

export interface GraduateOptions {
  gender?: 'male' | 'female'
  college?: KFUPMCollege
  scale?: number
  ringColor?: number | null
  ring?: boolean
}

export function createKFUPMGraduate(THREE: typeof ThreeNS, options: GraduateOptions = {}): ThreeNS.Group {
  const { gender = 'male', college = 'computing', scale = 1, ringColor = null, ring: withRing = true } = options

  const collegeHex = KFUPM_COLLEGE_COLORS[college] ?? KFUPM_COLLEGE_COLORS.computing
  const root = new THREE.Group()
  root.name = `kfupm-graduate-${gender}-${college}`

  const matBlackCloth = new THREE.MeshStandardMaterial({ color: 0x1d1e22, roughness: 0.62, metalness: 0.05 })
  const matWhiteCloth = new THREE.MeshStandardMaterial({ color: 0xf5f6f8, roughness: 0.55, metalness: 0.02 })
  const matCollegeSatin = new THREE.MeshStandardMaterial({ color: collegeHex, roughness: 0.28, metalness: 0.35 })
  const matGold = new THREE.MeshStandardMaterial({ color: 0xd4a838, roughness: 0.25, metalness: 0.68 })
  const matShoes = new THREE.MeshStandardMaterial({ color: 0x141418, roughness: 0.35, metalness: 0.15 })
  const matSkin = new THREE.MeshStandardMaterial({ color: gender === 'female' ? 0xf2d3bf : 0xd69970, roughness: 0.48, metalness: 0.02 })
  const matDarkHair = new THREE.MeshStandardMaterial({ color: 0x1a1715, roughness: 0.6 })
  const matEye = new THREE.MeshStandardMaterial({ color: 0x151518, roughness: 0.2 })

  // 1. Circular map-marker ring base
  if (withRing) {
    const ringMat = new THREE.MeshStandardMaterial({ color: ringColor ?? 0xd8dde4, roughness: 0.35, metalness: 0.2 })
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.022, 16, 48), ringMat)
    ring.rotation.x = Math.PI / 2
    ring.position.y = 0.022
    ring.receiveShadow = true
    root.add(ring)
  }

  // 2. Shoes
  ;[-0.1, 0.1].forEach((x) => {
    const shoe = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.09, 8, 16), matShoes)
    shoe.rotation.x = Math.PI / 2
    shoe.scale.set(1, 1, 0.65)
    shoe.position.set(x, 0.045, 0.03)
    shoe.castShadow = true
    root.add(shoe)
  })

  // 3. Inner robe (thobe / abaya base)
  const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 0.86, 32), gender === 'male' ? matWhiteCloth : matBlackCloth)
  robe.position.y = 0.5
  robe.castShadow = true
  robe.receiveShadow = true
  root.add(robe)

  // 4. Outer garment
  if (gender === 'male') {
    matBlackCloth.side = THREE.DoubleSide
    const bisht = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.285, 0.82, 32, 1, true, Math.PI * 0.18, Math.PI * 1.64), matBlackCloth)
    bisht.position.y = 0.51
    bisht.castShadow = true
    root.add(bisht)
    ;[-1, 1].forEach((side) => {
      const angle = side * 0.56
      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.78, 0.022), matGold)
      trim.position.set(Math.sin(angle) * 0.23, 0.52, Math.cos(angle) * 0.22)
      trim.rotation.z = -side * 0.08
      root.add(trim)
    })
  } else {
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.042, 12, 32), matCollegeSatin)
    collar.rotation.x = Math.PI / 2 + 0.18
    collar.scale.set(1.08, 0.95, 0.75)
    collar.position.set(0, 0.91, 0.01)
    collar.castShadow = true
    root.add(collar)
    const vTip = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.14, 4), matCollegeSatin)
    vTip.rotation.x = Math.PI
    vTip.rotation.y = Math.PI / 4
    vTip.scale.set(1.2, 1, 0.45)
    vTip.position.set(0, 0.83, 0.175)
    root.add(vTip)
  }

  // 5. Gold octagonal crest
  const crest = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.012, 8), matGold)
  crest.rotation.x = Math.PI / 2
  crest.position.set(0.115, 0.78, 0.185)
  root.add(crest)

  // 6. Arms & hands
  ;[-1, 1].forEach((side) => {
    const armGroup = new THREE.Group()
    armGroup.name = side < 0 ? 'arm-l' : 'arm-r'
    armGroup.position.set(side * 0.23, 0.84, 0)
    armGroup.rotation.z = side * 0.14

    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.072, 0.38, 20), matBlackCloth)
    sleeve.position.y = -0.18
    sleeve.castShadow = true
    armGroup.add(sleeve)

    if (gender === 'male') {
      const stripe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.062, 0.075, 0.37, 20, 1, false, side > 0 ? 0 : Math.PI, Math.PI * 0.95),
        matCollegeSatin,
      )
      stripe.position.y = -0.175
      armGroup.add(stripe)
      const sleeveGold = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.37, 0.012), matGold)
      sleeveGold.position.set(side * 0.066, -0.175, 0.02)
      armGroup.add(sleeveGold)
    }

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.046, 16, 16), matSkin)
    hand.scale.set(0.9, 1.15, 0.85)
    hand.position.y = -0.4
    hand.castShadow = true
    armGroup.add(hand)
    root.add(armGroup)
  })

  // 7. Neck & head
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.1, 20), matSkin)
  neck.position.y = 0.96
  root.add(neck)
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.175, 32, 32), matSkin)
  head.scale.set(0.95, 1.06, 0.98)
  head.position.y = 1.14
  head.castShadow = true
  root.add(head)
  ;[-0.055, 0.055].forEach((x) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 12), matEye)
    eye.position.set(x, 1.155, 0.158)
    root.add(eye)
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.011, 0.012), matDarkHair)
    brow.position.set(x, 1.19, 0.156)
    brow.rotation.z = x < 0 ? 0.08 : -0.08
    root.add(brow)
  })
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.02, 12, 12), matSkin)
  nose.scale.set(0.9, 1.2, 1.1)
  nose.position.set(0, 1.13, 0.172)
  root.add(nose)

  // 8. Headwear
  if (gender === 'male') {
    const beard = new THREE.Mesh(new THREE.SphereGeometry(0.178, 24, 24, 0, Math.PI * 2, Math.PI * 0.56, Math.PI * 0.44), matDarkHair)
    beard.scale.set(0.96, 1.05, 0.99)
    beard.position.y = 1.135
    root.add(beard)
    const ghutraCap = new THREE.Mesh(new THREE.SphereGeometry(0.192, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.52), matWhiteCloth)
    ghutraCap.position.y = 1.15
    ghutraCap.castShadow = true
    root.add(ghutraCap)
    const ghutraBack = new THREE.Mesh(new THREE.CylinderGeometry(0.192, 0.22, 0.34, 24, 1, false, Math.PI * 0.25, Math.PI * 1.5), matWhiteCloth)
    ghutraBack.position.y = 1.01
    ghutraBack.castShadow = true
    root.add(ghutraBack)
    ;[1.265, 1.295].forEach((y) => {
      const egal = new THREE.Mesh(new THREE.TorusGeometry(0.172, 0.018, 12, 36), matDarkHair)
      egal.rotation.x = Math.PI / 2
      egal.position.y = y
      root.add(egal)
    })
  } else {
    const hijabHood = new THREE.Mesh(new THREE.SphereGeometry(0.19, 32, 24, Math.PI * 0.2, Math.PI * 1.6, 0, Math.PI * 0.72), matBlackCloth)
    hijabHood.rotation.y = Math.PI / 2
    hijabHood.position.y = 1.14
    hijabHood.castShadow = true
    root.add(hijabHood)
    const hijabNeck = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.042, 14, 32), matBlackCloth)
    hijabNeck.rotation.x = Math.PI / 2
    hijabNeck.position.y = 0.985
    root.add(hijabNeck)
    const capCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.185, 0.11, 24), matBlackCloth)
    capCrown.position.y = 1.29
    root.add(capCrown)
    const capBoard = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.02, 0.36), matBlackCloth)
    capBoard.rotation.y = Math.PI / 4
    capBoard.position.y = 1.35
    capBoard.castShadow = true
    root.add(capBoard)
    const tasselCord = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.16, 8), matDarkHair)
    tasselCord.position.set(-0.18, 1.27, 0.06)
    root.add(tasselCord)
    const tasselTip = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.07, 10), matDarkHair)
    tasselTip.position.set(-0.18, 1.18, 0.06)
    root.add(tasselTip)
  }

  root.scale.setScalar(scale)
  return root
}

/** Free the geometries and materials of a built graduate. */
export function disposeGraduate(root: ThreeNS.Object3D) {
  root.traverse((o) => {
    const m = o as ThreeNS.Mesh
    if (!m.isMesh) return
    m.geometry.dispose()
    ;(Array.isArray(m.material) ? m.material : [m.material]).forEach((x) => x.dispose())
  })
}
