import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'

export interface POIData {
  id: string
  labelVi: string
  labelEn: string
  subtitleVi: string
  subtitleEn: string
  emoji: string
  position: THREE.Vector3
  object3D?: THREE.Object3D
}

export type DayPhase = 'dawn' | 'morning' | 'noon' | 'afternoon' | 'evening' | 'night'

function getDayPhase(): DayPhase {
  const h = new Date().getHours()
  if (h >= 5 && h < 7) return 'dawn'
  if (h >= 7 && h < 12) return 'morning'
  if (h >= 12 && h < 14) return 'noon'
  if (h >= 14 && h < 18) return 'afternoon'
  if (h >= 18 && h < 21) return 'evening'
  return 'night'
}

interface PhaseConfig {
  skyTop: number
  skyBottom: number
  hemiSky: number
  hemiGround: number
  hemiIntensity: number
  ambient: number
  ambientIntensity: number
  sunColor: number
  sunIntensity: number
  sunPos: [number, number, number]
  lanternIntensity: number
  frontFillIntensity: number
}

const PHASE_CONFIG: Record<DayPhase, PhaseConfig> = {
  dawn: {
    skyTop: 0x38BDF8,
    skyBottom: 0xFED7AA,
    hemiSky: 0xFFEDD5,
    hemiGround: 0x86EFAC,
    hemiIntensity: 0.95,
    ambient: 0xFFF7ED,
    ambientIntensity: 0.75,
    sunColor: 0xFFFBEB,
    sunIntensity: 1.3,
    sunPos: [6, 12, 10],
    lanternIntensity: 0.8,
    frontFillIntensity: 0.55
  },
  morning: {
    skyTop: 0x0EA5E9,
    skyBottom: 0xBAE6FD,
    hemiSky: 0xE0F2FE,
    hemiGround: 0x86EFAC,
    hemiIntensity: 1.05,
    ambient: 0xFFFFFF,
    ambientIntensity: 0.8,
    sunColor: 0xFFFBEB,
    sunIntensity: 1.4,
    sunPos: [8, 18, 12],
    lanternIntensity: 0.4,
    frontFillIntensity: 0.55
  },
  noon: {
    skyTop: 0x0284C7,
    skyBottom: 0xE0F2FE,
    hemiSky: 0xFFFFFF,
    hemiGround: 0xBBF7D0,
    hemiIntensity: 1.15,
    ambient: 0xFFFFFF,
    ambientIntensity: 0.85,
    sunColor: 0xFFFFFF,
    sunIntensity: 1.45,
    sunPos: [0, 22, 4],
    lanternIntensity: 0.3,
    frontFillIntensity: 0.6
  },
  afternoon: {
    skyTop: 0x38BDF8,
    skyBottom: 0xFED7AA,
    hemiSky: 0xFFEDD5,
    hemiGround: 0x86EFAC,
    hemiIntensity: 1.0,
    ambient: 0xFFF7ED,
    ambientIntensity: 0.75,
    sunColor: 0xFFFBEB,
    sunIntensity: 1.35,
    sunPos: [-8, 16, 12],
    lanternIntensity: 0.6,
    frontFillIntensity: 0.55
  },
  evening: {
    skyTop: 0x4338CA,
    skyBottom: 0xFDBA74,
    hemiSky: 0xFFEDD5,
    hemiGround: 0x4E342E,
    hemiIntensity: 0.9,
    ambient: 0xFFEDD5,
    ambientIntensity: 0.7,
    sunColor: 0xFB923C,
    sunIntensity: 1.1,
    sunPos: [-12, 8, 8],
    lanternIntensity: 1.4,
    frontFillIntensity: 0.55
  },
  night: {
    skyTop: 0x1E1B4B,
    skyBottom: 0x312E81,
    hemiSky: 0x818CF8,
    hemiGround: 0x312E81,
    hemiIntensity: 0.85,
    ambient: 0x6366F1,
    ambientIntensity: 0.65,
    sunColor: 0xE0E7FF,
    sunIntensity: 0.7,
    sunPos: [0, 14, 2],
    lanternIntensity: 1.8,
    frontFillIntensity: 0.55
  }
}

function normalizeModel(model: THREE.Object3D, targetHeight: number, groundY = 0.4): THREE.Box3 {
  model.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(model)
  const size = new THREE.Vector3()
  box.getSize(size)
  if (size.y > 0.001) {
    const scale = targetHeight / size.y
    model.scale.multiplyScalar(scale)
    model.updateMatrixWorld(true)
    const newBox = new THREE.Box3().setFromObject(model)
    model.position.y += (groundY - newBox.min.y)
    return new THREE.Box3().setFromObject(model)
  }
  return box
}

function createSkyTexture(topHex: number, bottomHex: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 16
  canvas.height = 256
  const ctx = canvas.getContext('2d')
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 256)
    const c1 = new THREE.Color(topHex)
    const c2 = new THREE.Color(bottomHex)
    grad.addColorStop(0, `#${c1.getHexString()}`)
    grad.addColorStop(1, `#${c2.getHexString()}`)
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 16, 256)
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.needsUpdate = true
  return tex
}

export class WorldEngine {
  canvas: HTMLCanvasElement
  scene: THREE.Scene
  camera: THREE.PerspectiveCamera
  renderer: THREE.WebGLRenderer
  loader: GLTFLoader
  ambientLight: THREE.AmbientLight
  hemiLight: THREE.HemisphereLight
  sunLight: THREE.DirectionalLight
  frontFillLight: THREE.DirectionalLight
  lanternLights: THREE.PointLight[] = []
  animationMixers: THREE.AnimationMixer[] = []
  cloudPuffs: { mesh: THREE.Mesh; angle: number; radius: number; speed: number; baseY: number }[] = []
  clock: THREE.Clock
  poiData: POIData[] = []
  onPOIClick?: (id: string) => void
  onReady?: () => void

  private _cameraView: 'overview' | 'close' = 'close'
  private _highlightId: string | null = null
  private _highlightTween = 0
  private _animId = 0
  private _isDragging = false
  private _prevX = 0
  private _prevY = 0
  private _prevDist = 0
  private _dragDistance = 0
  private _islandGroup: THREE.Group

  // Camera orbit angles with smooth damping
  private _theta = Math.PI / 4
  private _phi = Math.PI / 3.0 // ~60deg isometric tilt
  private _radius = 25.5
  private _targetTheta = Math.PI / 4
  private _targetPhi = Math.PI / 3.0
  private _targetRadius = 25.5
  private _minRadius = 15.0
  private _maxRadius = 38.0

  private _resizeObserver?: ResizeObserver
  private _resizeHandler: () => void

  constructor(canvas: HTMLCanvasElement, onPOIClick?: (id: string) => void, onReady?: () => void) {
    this.canvas = canvas
    this.onPOIClick = onPOIClick
    this.onReady = onReady
    this.clock = new THREE.Clock()
    this.loader = new GLTFLoader()

    // Scene
    this.scene = new THREE.Scene()

    // Camera initial aspect
    const initialAspect = canvas.clientWidth > 0 && canvas.clientHeight > 0
      ? canvas.clientWidth / canvas.clientHeight
      : (typeof window !== 'undefined' ? window.innerWidth / window.innerHeight : 1)

    this.camera = new THREE.PerspectiveCamera(46, initialAspect, 0.1, 200)

    // Renderer: pass false as 3rd parameter to avoid locking inline style dimensions
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false })
    this.renderer.setPixelRatio(typeof window !== 'undefined' ? Math.min(window.devicePixelRatio, 2) : 1)
    const w = canvas.clientWidth || (typeof window !== 'undefined' ? window.innerWidth : 800)
    const h = canvas.clientHeight || (typeof window !== 'undefined' ? window.innerHeight : 600)
    this.renderer.setSize(w, h, false)
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.05

    // Lighting setup
    this.hemiLight = new THREE.HemisphereLight(0xE0F2FE, 0x86EFAC, 1.05)
    this.scene.add(this.hemiLight)

    this.ambientLight = new THREE.AmbientLight(0xffffff, 0.8)
    this.scene.add(this.ambientLight)

    // Sunlight (directional key light with shadow)
    this.sunLight = new THREE.DirectionalLight(0xfffbeb, 1.35)
    this.sunLight.castShadow = true
    this.sunLight.shadow.mapSize.set(1024, 1024)
    this.sunLight.shadow.camera.near = 0.5
    this.sunLight.shadow.camera.far = 70
    this.sunLight.shadow.camera.left = -16
    this.sunLight.shadow.camera.right = 16
    this.sunLight.shadow.camera.top = 16
    this.sunLight.shadow.camera.bottom = -16
    this.sunLight.shadow.bias = -0.0005
    this.scene.add(this.sunLight)

    // Dedicated front fill light for illuminating facades, well, Lumi, and grass
    this.frontFillLight = new THREE.DirectionalLight(0xffffff, 0.55)
    this.frontFillLight.position.set(0, 10, 14)
    this.frontFillLight.castShadow = false
    this.scene.add(this.frontFillLight)

    // Fog for horizon blend
    this.scene.fog = new THREE.FogExp2(0xFED7AA, 0.012)

    // Island group (rotates on swipe)
    this._islandGroup = new THREE.Group()
    this.scene.add(this._islandGroup)

    // Apply day phase palette
    this._applyDayPhase()

    // Build organic diorama floating island
    this._buildIsland()

    // Setup user interactions
    this._setupInput()

    // Setup responsive framing
    this._updateCameraAspect()

    // Window and ResizeObserver setup
    this._resizeHandler = () => this._onResize()
    if (typeof window !== 'undefined') {
      window.addEventListener('resize', this._resizeHandler)
    }

    const targetObs = canvas.parentElement || canvas
    if (typeof ResizeObserver !== 'undefined') {
      this._resizeObserver = new ResizeObserver(() => this._onResize())
      this._resizeObserver.observe(targetObs)
    }

    // Start loop
    this._animate()

    // Notify ready
    if (this.onReady) {
      setTimeout(() => this.onReady?.(), 100)
    }
  }

  private _applyDayPhase() {
    const phase = getDayPhase()
    const cfg = PHASE_CONFIG[phase]

    if (typeof document !== 'undefined') {
      this.scene.background = createSkyTexture(cfg.skyTop, cfg.skyBottom)
    }
    if (this.scene.fog) {
      (this.scene.fog as THREE.FogExp2).color.set(cfg.skyBottom)
    }

    this.hemiLight.color.set(cfg.hemiSky)
    this.hemiLight.groundColor.set(cfg.hemiGround)
    this.hemiLight.intensity = cfg.hemiIntensity

    this.ambientLight.color.set(cfg.ambient)
    this.ambientLight.intensity = cfg.ambientIntensity

    this.sunLight.color.set(cfg.sunColor)
    this.sunLight.intensity = cfg.sunIntensity
    this.sunLight.position.set(...cfg.sunPos)

    this.frontFillLight.intensity = cfg.frontFillIntensity

    this.lanternLights.forEach(l => {
      l.intensity = cfg.lanternIntensity
    })
  }

  private _buildIsland() {
    // 1. Organic Rock Strata Keel
    const islandRadiusX = 7.2
    const islandRadiusZ = 7.4
    const radialSegments = 48
    const heightSegments = 20

    const keelGeo = new THREE.CylinderGeometry(
      islandRadiusX,
      0.35,
      7.5,
      radialSegments,
      heightSegments,
      true
    )

    const posAttr = keelGeo.attributes.position
    const colors: number[] = []
    const v = new THREE.Vector3()

    const colSoil = new THREE.Color('#4a382c')
    const colGranite = new THREE.Color('#5c4d44')
    const colBasalt = new THREE.Color('#2e2722')

    for (let i = 0; i < posAttr.count; i++) {
      v.fromBufferAttribute(posAttr, i)
      const angle = Math.atan2(v.z, v.x)
      const normalizedY = (v.y + 3.75) / 7.5

      const cosA = Math.cos(angle)
      const sinA = Math.sin(angle)

      const p = 1.0 - 0.25 * normalizedY
      const squircleX = Math.sign(cosA) * Math.pow(Math.abs(cosA), p)
      const squircleZ = Math.sign(sinA) * Math.pow(Math.abs(sinA), p)

      const wobble = 1.0 + 0.06 * Math.sin(angle * 4 + 1.2) + 0.03 * Math.cos(angle * 6)
      const strataLedge = 1.0 + Math.sin(normalizedY * Math.PI * 10) * 0.035
      const taper = Math.pow(normalizedY, 0.44)
      const rockNoise = 1.0 + (1.0 - normalizedY) * 0.08 * Math.sin(v.y * 2.5 + angle * 4)

      v.x = squircleX * islandRadiusX * wobble * strataLedge * taper * rockNoise
      v.z = squircleZ * islandRadiusZ * wobble * strataLedge * taper * rockNoise

      if (normalizedY < 0.3) {
        v.x += (0.3 - normalizedY) * 1.5
        v.z -= (0.3 - normalizedY) * 0.8
      }

      posAttr.setXYZ(i, v.x, v.y, v.z)

      const c = new THREE.Color()
      if (normalizedY > 0.7) {
        c.copy(colSoil).lerp(colGranite, (1.0 - normalizedY) * 3.3)
      } else if (normalizedY > 0.25) {
        c.copy(colGranite).lerp(colBasalt, (0.7 - normalizedY) * 2.2)
      } else {
        c.copy(colBasalt)
      }

      const noise = Math.sin(angle * 6 + normalizedY * 8) * 0.03
      c.r = Math.max(0, Math.min(1, c.r + noise))
      c.g = Math.max(0, Math.min(1, c.g + noise))
      c.b = Math.max(0, Math.min(1, c.b + noise))

      colors.push(c.r, c.g, c.b)
    }

    keelGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    keelGeo.computeVertexNormals()

    const keelMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.04,
      flatShading: true
    })

    const keelMesh = new THREE.Mesh(keelGeo, keelMat)
    keelMesh.position.y = -3.75
    keelMesh.receiveShadow = true
    keelMesh.castShadow = true
    this._islandGroup.add(keelMesh)

    // 2. Lush Emerald Grass Top Cap
    const grassGeo = new THREE.CylinderGeometry(7.2, 7.0, 0.4, 48)
    const grassMat = new THREE.MeshStandardMaterial({
      color: 0x43A047,
      roughness: 0.65,
      metalness: 0.05,
      flatShading: true
    })
    const grass = new THREE.Mesh(grassGeo, grassMat)
    grass.receiveShadow = true
    grass.position.y = 0.2
    this._islandGroup.add(grass)

    // 3. Cobblestone Stepping Stone Trail
    this._buildCobblestoneTrail()

    // 4. Alpine Stream & Cascading Waterfall
    this._buildStreamAndWaterfall()

    // 5. 3D Fluffy Floating Clouds
    this._buildFloatingClouds()

    // 6. Floating Sparkles / Fairy Motes
    this._addParticles()

    // 7. Load 3D Models
    this._loadModels()
  }

  private _buildCobblestoneTrail() {
    const stoneGeo = new THREE.CylinderGeometry(0.32, 0.35, 0.06, 7)
    const stoneMat = new THREE.MeshStandardMaterial({
      color: 0x94A3B8,
      roughness: 0.85,
      metalness: 0.05,
      flatShading: true
    })

    const trailCoords: [number, number, number][] = [
      [0.0, 0.42, 0.5],
      [0.0, 0.42, 1.4],
      [-0.6, 0.42, 0.1],
      [-1.2, 0.42, -0.4],
      [-1.8, 0.42, -0.9],
      [-2.2, 0.42, -1.3],
      [0.6, 0.42, 0.1],
      [1.3, 0.42, -0.4],
      [2.0, 0.42, -0.9],
      [2.5, 0.42, -1.4],
      [0.1, 0.42, 1.9],
      [0.2, 0.42, 2.4],
      [0.15, 0.42, 2.8],
      [-0.8, 0.42, 0.8],
      [-1.6, 0.42, 1.0],
      [-2.4, 0.42, 1.1],
      [-3.2, 0.42, 1.2]
    ]

    trailCoords.forEach((coord, i) => {
      const stone = new THREE.Mesh(stoneGeo, stoneMat)
      const scaleVariation = 0.85 + (i % 3) * 0.15
      stone.scale.set(scaleVariation, 1, scaleVariation * (0.9 + (i % 2) * 0.2))
      stone.rotation.y = (i * 0.7)
      stone.position.set(coord[0], coord[1], coord[2])
      stone.receiveShadow = true
      this._islandGroup.add(stone)
    })
  }

  private _buildStreamAndWaterfall() {
    const poolGeo = new THREE.CircleGeometry(1.2, 20)
    poolGeo.rotateX(-Math.PI / 2)
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x06B6D4,
      roughness: 0.1,
      metalness: 0.25,
      transparent: true,
      opacity: 0.82
    })
    const pool = new THREE.Mesh(poolGeo, waterMat)
    pool.position.set(0.2, 0.42, 3.2)
    this._islandGroup.add(pool)

    const streamGeo = new THREE.PlaneGeometry(0.8, 2.6, 1, 8)
    streamGeo.rotateX(-Math.PI / 2)
    const stream = new THREE.Mesh(streamGeo, waterMat)
    stream.position.set(-0.5, 0.415, 4.4)
    stream.rotation.y = 0.35
    this._islandGroup.add(stream)

    const fallGeo = new THREE.PlaneGeometry(0.9, 4.5, 1, 10)
    const fallMat = new THREE.MeshStandardMaterial({
      color: 0x38BDF8,
      roughness: 0.15,
      metalness: 0.2,
      transparent: true,
      opacity: 0.75,
      side: THREE.DoubleSide
    })
    const fall = new THREE.Mesh(fallGeo, fallMat)
    fall.position.set(-1.1, -1.8, 5.8)
    fall.rotation.y = 0.3
    this._islandGroup.add(fall)
  }

  private _buildFloatingClouds() {
    const cloudGroup = new THREE.Group()
    const puffGeo = new THREE.DodecahedronGeometry(1.2, 1)
    const puffMat = new THREE.MeshStandardMaterial({
      color: 0xFDF2F8,
      roughness: 0.95,
      metalness: 0.02,
      transparent: true,
      opacity: 0.85,
      flatShading: true
    })

    this.cloudPuffs = []
    const count = 10
    for (let i = 0; i < count; i++) {
      const puff = new THREE.Mesh(puffGeo, puffMat)
      const angle = (i / count) * Math.PI * 2
      const radius = 8.5 + (i % 3) * 2.2
      const baseY = -3.2 - (i % 3) * 1.0
      const scaleX = 1.3 + (i % 2) * 0.6
      const scaleY = 0.7 + (i % 3) * 0.3
      const scaleZ = 1.2 + (i % 2) * 0.4
      puff.scale.set(scaleX, scaleY, scaleZ)
      puff.position.set(Math.cos(angle) * radius, baseY, Math.sin(angle) * radius)
      cloudGroup.add(puff)

      this.cloudPuffs.push({
        mesh: puff,
        angle,
        radius,
        speed: 0.015 + (i % 3) * 0.008,
        baseY
      })
    }
    this._islandGroup.add(cloudGroup)
  }

  private _addParticles() {
    const count = 80
    const geo = new THREE.BufferGeometry()
    const positions = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      const r = 7 + Math.random() * 8
      const angle = Math.random() * Math.PI * 2
      positions[i * 3] = Math.cos(angle) * r
      positions[i * 3 + 1] = -3 + Math.random() * 9
      positions[i * 3 + 2] = Math.sin(angle) * r
    }
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    const mat = new THREE.PointsMaterial({
      color: 0xFFFBEB,
      size: 0.1,
      transparent: true,
      opacity: 0.75
    })
    this.scene.add(new THREE.Points(geo, mat))
  }

  private _loadModel(url: string, onLoad: (gltf: { scene: THREE.Group; animations: THREE.AnimationClip[] }) => void) {
    this.loader.load(
      url,
      onLoad,
      undefined,
      (err) => {
        if (url.startsWith('/assets/world3d/')) {
          const fallbackUrl = url.replace('/assets/world3d/', '/assets/')
          this.loader.load(fallbackUrl, onLoad, undefined, (e2) => console.warn('Model load failed:', url, err))
        } else {
          console.warn('Model load failed:', url, err)
        }
      }
    )
  }

  private _loadModels() {
    // 4 POI definitions corresponding to healthclues-mobile world.tsx interactions
    this.poiData = [
      {
        id: 'herbal',
        labelVi: 'Nhà Thảo Mộc',
        labelEn: 'Herbal House',
        subtitleVi: 'Thảo Dược',
        subtitleEn: 'Herbalism',
        emoji: '🌿',
        position: new THREE.Vector3(-2.4, 3.0, -1.6)
      },
      {
        id: 'detective',
        labelVi: 'Vọng Lâu Phá Án',
        labelEn: 'Detective Pavilion',
        subtitleVi: 'Điều Tra',
        subtitleEn: 'Investigation',
        emoji: '🔍',
        position: new THREE.Vector3(2.8, 3.6, -2.0)
      },
      {
        id: 'well',
        labelVi: 'Suối Nguồn',
        labelEn: 'Source Well',
        subtitleVi: 'Hồi Nước',
        subtitleEn: 'Hydration',
        emoji: '💧',
        position: new THREE.Vector3(0.2, 2.3, 3.0)
      },
      {
        id: 'sound',
        labelVi: 'Vườn Âm Thanh',
        labelEn: 'Sound Garden',
        subtitleVi: 'Thư Giãn',
        subtitleEn: 'Relaxation',
        emoji: '🎵',
        position: new THREE.Vector3(-4.0, 2.5, 1.2)
      }
    ]

    const phase = getDayPhase()
    const lanternInt = PHASE_CONFIG[phase].lanternIntensity

    // 1. Herbal House -> fantasy_house_1.glb (pos: [-2.4, 0.4, -1.6], rotY: 0.45, targetHeight: 2.2)
    this._loadModel('/assets/world3d/world/fantasy_house_1.glb', (gltf) => {
      const model = gltf.scene
      model.position.set(-2.4, 0.4, -1.6)
      model.rotation.y = 0.45
      normalizeModel(model, 2.2, 0.4)
      model.traverse(c => {
        if ((c as THREE.Mesh).isMesh) {
          (c as THREE.Mesh).castShadow = true
          ;(c as THREE.Mesh).receiveShadow = true
        }
      })
      this._islandGroup.add(model)
      this.poiData[0].object3D = model
    })

    // 2. Detective Inn -> fantasy_inn.glb (pos: [2.8, 0.4, -2.0], rotY: -0.5, targetHeight: 2.6)
    this._loadModel('/assets/world3d/world/fantasy_inn.glb', (gltf) => {
      const model = gltf.scene
      model.position.set(2.8, 0.4, -2.0)
      model.rotation.y = -0.5
      normalizeModel(model, 2.6, 0.4)
      model.traverse(c => {
        if ((c as THREE.Mesh).isMesh) {
          (c as THREE.Mesh).castShadow = true
          ;(c as THREE.Mesh).receiveShadow = true
        }
      })
      this._islandGroup.add(model)
      this.poiData[1].object3D = model
    })

    // 3. Source Well -> well.glb (pos: [0.2, 0.4, 3.0], rotY: 0, targetHeight: 1.5)
    this._loadModel('/assets/world3d/world/well.glb', (gltf) => {
      const model = gltf.scene
      model.position.set(0.2, 0.4, 3.0)
      normalizeModel(model, 1.5, 0.4)
      model.traverse(c => {
        if ((c as THREE.Mesh).isMesh) {
          (c as THREE.Mesh).castShadow = true
          ;(c as THREE.Mesh).receiveShadow = true
        }
      })
      this._islandGroup.add(model)
      this.poiData[2].object3D = model
    })

    // 4. Sound Garden Gazebo -> gazebo.glb (pos: [-4.0, 0.4, 1.2], rotY: 0.3, targetHeight: 1.8)
    this._loadModel('/assets/world3d/world/gazebo.glb', (gltf) => {
      const model = gltf.scene
      model.position.set(-4.0, 0.4, 1.2)
      model.rotation.y = 0.3
      normalizeModel(model, 1.8, 0.4)
      model.traverse(c => {
        if ((c as THREE.Mesh).isMesh) (c as THREE.Mesh).castShadow = true
      })
      this._islandGroup.add(model)
      this.poiData[3].object3D = model
    })

    // 5. Companion Lumi -> Fox.glb (pos: [0.0, 0.4, 1.0], rotY: 0.2, targetHeight: 1.15)
    this._loadModel('/assets/world3d/characters/Fox.glb', (gltf) => {
      const model = gltf.scene
      model.position.set(0.0, 0.4, 1.0)
      model.rotation.set(0, 0.2, 0)
      normalizeModel(model, 1.15, 0.4)
      model.traverse(c => {
        if ((c as THREE.Mesh).isMesh) (c as THREE.Mesh).castShadow = true
      })
      this._islandGroup.add(model)

      if (gltf.animations.length > 0) {
        const mixer = new THREE.AnimationMixer(model)
        const surveyClip = gltf.animations.find(a => a.name.toLowerCase().includes('survey')) ||
                           gltf.animations.find(a => a.name.toLowerCase().includes('idle')) ||
                           gltf.animations[0]
        if (surveyClip) {
          const action = mixer.clipAction(surveyClip)
          action.play()
          this.animationMixers.push(mixer)
        }
      }
    })

    // 6. Trees
    const treePositions: [number, number, number][] = [
      [-4.6, 0.4, -0.8],
      [4.2, 0.4, 0.5],
      [-2.5, 0.4, 4.2],
      [3.8, 0.4, -3.8]
    ]
    treePositions.forEach((pos, i) => {
      this._loadModel('/assets/world3d/environment/tree_small_02.glb', (gltf) => {
        const model = gltf.scene
        model.position.set(pos[0], pos[1], pos[2])
        normalizeModel(model, 1.9 + (i % 2) * 0.3, 0.4)
        model.traverse(c => {
          if ((c as THREE.Mesh).isMesh) (c as THREE.Mesh).castShadow = true
        })
        this._islandGroup.add(model)
      })
    })

    // 7. Lanterns with warm golden point lights
    const lanternPositions: [number, number, number][] = [
      [1.4, 0.4, 2.5],
      [-1.2, 0.4, 0.2]
    ]
    lanternPositions.forEach(pos => {
      this._loadModel('/assets/world3d/environment/Lantern_01.glb', (gltf) => {
        const model = gltf.scene
        model.position.set(pos[0], pos[1], pos[2])
        normalizeModel(model, 0.85, 0.4)
        this._islandGroup.add(model)

        const glow = new THREE.PointLight(0xFFB300, lanternInt, 4.5)
        glow.position.set(pos[0], 1.1, pos[2])
        this._islandGroup.add(glow)
        this.lanternLights.push(glow)
      })
    })

    // 8. Flowers
    for (let i = 0; i < 6; i++) {
      this._loadModel('/assets/world3d/environment/flower_gazania.glb', (gltf) => {
        const model = gltf.scene
        const angle = (i / 6) * Math.PI * 2 + 0.3
        const r = 2.0 + Math.random() * 3.2
        model.position.set(Math.cos(angle) * r, 0.4, Math.sin(angle) * r)
        normalizeModel(model, 0.35 + Math.random() * 0.15, 0.4)
        this._islandGroup.add(model)
      })
    }
  }

  // Camera view control: 'overview' vs 'close'
  setCameraView(view: 'overview' | 'close') {
    this._cameraView = view
    const aspect = this.camera.aspect
    if (view === 'overview') {
      this._targetRadius = aspect < 1 ? 30.0 : 18.0
      this._targetPhi = Math.PI / 2.8 // slightly steeper overview angle
    } else {
      this._targetRadius = aspect < 1 ? 25.5 : 14.0
      this._targetPhi = Math.PI / 3.0
    }
  }

  // Landmark highlighting
  highlightLandmark(id?: string | null) {
    this._highlightId = id || null
    this._highlightTween = 1.0

    if (id) {
      const poi = this.poiData.find(p => p.id === id)
      if (poi) {
        // Point camera smoothly toward the highlighted POI
        const targetAngle = Math.atan2(poi.position.x, poi.position.z)
        this._targetTheta = targetAngle + Math.PI / 6
      }
    }
  }

  private _updateCamera() {
    const x = this._radius * Math.sin(this._phi) * Math.sin(this._theta)
    const y = this._radius * Math.cos(this._phi)
    const z = this._radius * Math.sin(this._phi) * Math.cos(this._theta)
    this.camera.position.set(x, y, z)
    this.camera.lookAt(0, 0.3, 0)
  }

  private _updateCameraAspect() {
    const w = this.canvas.clientWidth || (typeof window !== 'undefined' ? window.innerWidth : 800)
    const h = this.canvas.clientHeight || (typeof window !== 'undefined' ? window.innerHeight : 600)
    if (w <= 0 || h <= 0) return

    const aspect = w / h
    this.camera.aspect = aspect
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(w, h, false)

    const isOverview = this._cameraView === 'overview'
    const baseRadius = aspect < 1
      ? (isOverview ? 30.0 : Math.min(28.0, Math.max(24.0, 11.8 / aspect)))
      : (isOverview ? 18.0 : 14.0)

    this._minRadius = aspect < 1 ? 16.0 : 8.0
    this._maxRadius = aspect < 1 ? 38.0 : 26.0
    this._targetRadius = baseRadius
    this._radius = baseRadius
  }

  private _setupInput() {
    const c = this.canvas

    // Mouse drag
    c.addEventListener('mousedown', (e) => {
      this._isDragging = true
      this._prevX = e.clientX
      this._prevY = e.clientY
      this._dragDistance = 0
    })

    if (typeof window !== 'undefined') {
      window.addEventListener('mouseup', () => {
        this._isDragging = false
      })
    }

    c.addEventListener('mousemove', (e) => {
      if (!this._isDragging) return
      const dx = e.clientX - this._prevX
      const dy = e.clientY - this._prevY
      this._dragDistance += Math.hypot(dx, dy)

      this._targetTheta -= dx * 0.009
      this._targetPhi = Math.max(0.35, Math.min(Math.PI / 2.3, this._targetPhi + dy * 0.007))
      this._prevX = e.clientX
      this._prevY = e.clientY
    })

    c.addEventListener('wheel', (e) => {
      this._targetRadius = Math.max(
        this._minRadius,
        Math.min(this._maxRadius, this._targetRadius + e.deltaY * 0.02)
      )
    })

    // Touch interactions
    c.addEventListener('touchstart', (e) => {
      if (e.touches.length === 1) {
        this._isDragging = true
        this._prevX = e.touches[0].clientX
        this._prevY = e.touches[0].clientY
        this._dragDistance = 0
      } else if (e.touches.length === 2) {
        this._isDragging = false
        this._prevDist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        )
      }
    }, { passive: true })

    c.addEventListener('touchmove', (e) => {
      if (e.touches.length === 1 && this._isDragging) {
        const dx = e.touches[0].clientX - this._prevX
        const dy = e.touches[0].clientY - this._prevY
        this._dragDistance += Math.hypot(dx, dy)

        this._targetTheta -= dx * 0.011
        this._targetPhi = Math.max(0.35, Math.min(Math.PI / 2.3, this._targetPhi + dy * 0.009))
        this._prevX = e.touches[0].clientX
        this._prevY = e.touches[0].clientY
      } else if (e.touches.length === 2) {
        const dist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        )
        const diff = dist - this._prevDist
        this._targetRadius = Math.max(
          this._minRadius,
          Math.min(this._maxRadius, this._targetRadius - diff * 0.05)
        )
        this._prevDist = dist
      }
    }, { passive: true })

    c.addEventListener('touchend', () => {
      this._isDragging = false
    })

    c.addEventListener('click', (e) => this._onCanvasClick(e))
  }

  private _onCanvasClick(e: MouseEvent) {
    if (!this.onPOIClick) return
    if (this._dragDistance > 5) return

    const rect = this.canvas.getBoundingClientRect()
    const ndc = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    )
    const raycaster = new THREE.Raycaster()
    raycaster.setFromCamera(ndc, this.camera)

    for (const poi of this.poiData) {
      if (!poi.object3D) continue
      const hits = raycaster.intersectObject(poi.object3D, true)
      if (hits.length > 0) {
        this.onPOIClick(poi.id)
        return
      }
    }
  }

  getScreenPosition(worldPos: THREE.Vector3): { x: number; y: number } | null {
    const v = worldPos.clone()
    v.applyMatrix4(this._islandGroup.matrixWorld)
    const projected = v.project(this.camera)
    if (projected.z > 1) return null

    const rect = this.canvas.getBoundingClientRect()
    return {
      x: ((projected.x + 1) / 2) * rect.width + rect.left,
      y: ((-projected.y + 1) / 2) * rect.height + rect.top
    }
  }

  getPOIs(): POIData[] {
    return this.poiData
  }

  private _onResize() {
    this._updateCameraAspect()
  }

  private _animate() {
    this._animId = requestAnimationFrame(() => this._animate())
    const delta = this.clock.getDelta()

    this.animationMixers.forEach(m => m.update(delta))

    this.cloudPuffs.forEach(p => {
      p.angle += p.speed * delta
      p.mesh.position.x = Math.cos(p.angle) * p.radius
      p.mesh.position.z = Math.sin(p.angle) * p.radius
      p.mesh.position.y = p.baseY + Math.sin(p.angle * 2) * 0.2
    })

    const damping = 0.09
    this._theta += (this._targetTheta - this._theta) * damping
    this._phi += (this._targetPhi - this._phi) * damping
    this._radius += (this._targetRadius - this._radius) * damping

    this._updateCamera()
    this.renderer.render(this.scene, this.camera)
  }

  dispose() {
    cancelAnimationFrame(this._animId)
    if (typeof window !== 'undefined') {
      window.removeEventListener('resize', this._resizeHandler)
    }
    this._resizeObserver?.disconnect()
    this.renderer.dispose()
  }
}

export default WorldEngine
