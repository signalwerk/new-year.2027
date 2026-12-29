import * as T from 'three'
import { toy, type Toy } from './toys'
import { group, shade } from './shapes'

type Batch = { rig: Toy; pieces: T.InstancedMesh[] }
const neutral = new T.Color(1, 1, 1)
const flash = new T.Color(2.7, 2.1, 1.68)

// Pose one articulated toy per species, then copy the joint matrices into
// instance buffers. A pack of 20 raiders costs the same draw calls as one.
export class Cast {
  private batches = new Map<number, Batch>()
  private shadows: T.InstancedMesh
  private dummy = new T.Object3D()
  private tinted = new T.Color()
  constructor(private scene: T.Scene) {
    const pool = shade(group(), 0, 0, 1, 1)
    this.shadows = new T.InstancedMesh(pool.geometry, pool.material, 160)
    this.shadows.frustumCulled = false
    this.shadows.count = 0
    scene.add(this.shadows)
  }
  begin() {
    this.shadows.count = 0
    for (const { pieces } of this.batches.values()) for (const piece of pieces) piece.count = 0
  }
  get(type: number, hat: number) {
    const key = type + hat * 100
    let batch = this.batches.get(key)
    if (!batch) {
      const rig = toy(type, hat, true),
        pieces: T.InstancedMesh[] = []
      rig.root.traverse((part) => {
        if (!(part instanceof T.Mesh)) return
        // Seven fully upgraded Raptor nests, an extra slot each and two guards.
        const piece = new T.InstancedMesh(part.geometry, part.material, 112)
        piece.instanceMatrix.setUsage(T.DynamicDrawUsage)
        piece.count = 0
        piece.frustumCulled = false
        piece.castShadow = piece.receiveShadow = true
        pieces.push(piece)
        this.scene.add(piece)
      })
      batch = { rig, pieces }
      this.batches.set(key, batch)
    }
    return batch
  }
  submit({ rig, pieces }: Batch, brightness: number, shadowSize: number) {
    if (!rig.root.visible) return
    rig.root.updateMatrixWorld()
    let i = 0
    this.tinted.copy(neutral).lerp(flash, brightness)
    rig.root.traverse((part) => {
      if (!(part instanceof T.Mesh)) return
      const mesh = pieces[i++]
      mesh.setMatrixAt(mesh.count, part.matrixWorld)
      mesh.setColorAt(mesh.count++, this.tinted)
    })
    if (shadowSize > 0) {
      this.dummy.rotation.x = -Math.PI / 2
      this.dummy.position.copy(rig.root.position)
      this.dummy.position.y = 0.044
      this.dummy.scale.set(shadowSize, shadowSize * 0.82, 1)
      this.dummy.updateMatrix()
      this.shadows.setMatrixAt(this.shadows.count++, this.dummy.matrix)
    }
  }
  end() {
    this.shadows.instanceMatrix.needsUpdate = true
    for (const { pieces } of this.batches.values())
      for (const o of pieces) {
        o.visible = o.count > 0
        if (!o.visible) continue
        o.instanceMatrix.needsUpdate = true
        if (o.instanceColor) o.instanceColor.needsUpdate = true
      }
  }
}
