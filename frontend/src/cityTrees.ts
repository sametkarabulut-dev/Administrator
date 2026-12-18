import { BufferGeometry, DoubleSide, Float32BufferAttribute, InstancedMesh, Matrix4, MeshBasicMaterial } from 'three'
import type { Plot } from './ground'
import { pine, treeLimit } from './forest'

export function createTrees() {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(pine.flatMap(face=>face.points.flat()),3))
  const color = new Float32BufferAttribute(new Float32Array(pine.length*9),3)
  geometry.setAttribute('color',color)
  const material = new MeshBasicMaterial({ vertexColors:true, side:DoubleSide })
  const mesh = new InstancedMesh(geometry,material,treeLimit)
  mesh.frustumCulled = false
  mesh.count = 0
  const matrix = new Matrix4()
  function update(trees: Plot['trees']) {
    mesh.count = trees.length
    for (let i=0;i<trees.length;i++) {
      const [x,y,z,s] = trees[i]
      matrix.makeScale(s,s,s).setPosition(x,y,z)
      mesh.setMatrixAt(i,matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  }
  let previous = -1
  function setSnow(amount:number) {
    if (amount === previous) return
    previous = amount
    let offset = 0
    for (const {green,winter} of pine) {
      for (let i=0;i<9;i++) {
        const j = i%3
        color.array[offset++] = green[j]+(winter[j]-green[j])*amount
      }
    }
    color.needsUpdate = true
  }
  function dispose() {
    material.dispose()
    geometry.dispose()
    mesh.dispose()
  }
  return {mesh,update,dispose,setSnow}
}
