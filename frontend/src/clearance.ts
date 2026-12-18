import { MercatorCoordinate } from 'maplibre-gl'
import { BoxGeometry, BufferGeometry, DirectionalLight, DoubleSide, Float32BufferAttribute, Group,
  HemisphereLight, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, Color,
  Scene, SphereGeometry, Vector3 } from 'three'
import { model } from './Vehicle'
import { driftEnd, driftStart, trafficAt, type Section } from './snowMotion'

const paints = [0xcb3233,0xe5edf5,0x1566aa,0xe59220,0x345261]

// Kenti çizen WebGL bağlamını ve arazi üçgenlerini kullan. Kare başına yeni model oluşturma.
export function createClearance(scene: Scene, section: Section) {
  const {points, length, width} = section
  const root = new Group()
  const loader = model('loader')
  const sun = new DirectionalLight(0xfff6df,2.1)
  sun.position.set(-4,-5,9)
  root.add(new HemisphereLight(0xeaf6ff,0xa3b7d0,2),sun,loader.body)
  scene.add(root)

  const fleet = new InstancedMesh(new BoxGeometry(),new MeshLambertMaterial({side:DoubleSide}),paints.length*16)
  const spray = new InstancedMesh(new SphereGeometry(1,5,4),new MeshBasicMaterial({color:0xf5fbff}),50)
  const geometry = new BufferGeometry()
  const bank = new Mesh(geometry,new MeshBasicMaterial({vertexColors:true,side:DoubleSide}))
  for (const part of [fleet,spray,bank]) part.frustumCulled = false
  root.add(fleet,spray,bank)
  const start = Math.floor(length*driftStart), end = Math.ceil(length*driftEnd)
  const cols = 17, size = (end-start+1)*cols
  const xyz = new Float32BufferAttribute(new Float32Array(size*3),3)
  const base = new Float32Array(size)
  const depths = new Float32Array(size)
  const colors = [], faces = []
  for (let i=0; i<size; i++) {
    const j = i%cols, edge = Math.abs(j-8)/8
    const noise = Math.sin(i*5.73)*.05 + Math.cos(i*.29)*.12
    depths[i] = .8+noise+.25*Math.sin(i/37)**2
    const shade = .98-.24*edge**3+noise*.28
    colors.push(shade*.87,shade*.96,Math.min(1,shade*1.14))
    if (i>=cols && j) faces.push(i-cols-1,i-1,i, i,i-cols,i-cols-1)
  }
  geometry.setIndex(faces)
  geometry.setAttribute('position',xyz)
  geometry.setAttribute('color',new Float32BufferAttribute(colors,3))

  const path = points.map(()=>new Vector3())
  let previous = -1
  function align(origin: MercatorCoordinate, height: (x:number,y:number)=>number) {
    previous = -1
    const unit = origin.meterInMercatorCoordinateUnits()
    points.forEach((p,i)=>{
      const m = MercatorCoordinate.fromLngLat(p)
      const x = (m.x-origin.x)/unit, y = (m.y-origin.y)/unit
      path[i].set(x,y,height(x,y))
    })
    for (let i=0;i<size;i++) {
      const row = start+Math.floor(i/cols)
      const p = path[row], q = path[row+1]
      const yaw = Math.atan2(q.y-p.y,q.x-p.x)
      const side = (i%cols-8)/8*(width/2+.44+.17*Math.sin(row*.7))
      const x = p.x-side*Math.sin(yaw), y = p.y+side*Math.cos(yaw)
      base[i] = height(x,y)
      xyz.setXYZ(i,x,y,base[i])
    }
  }

  const frame = new Group()
  function pose(m: number, side: number) {
    const i = Math.max(0,Math.min(length-1,Math.floor(m)))
    const a = path[i], b = path[i+1]
    const yaw = Math.atan2(b.y-a.y,b.x-a.x)
    frame.position.lerpVectors(a,b,m-i)
    frame.position.x -= Math.sin(yaw)*side
    frame.position.y += Math.cos(yaw)*side
    frame.position.z += .06
    frame.rotation.set(0,-Math.atan2(b.z-a.z,Math.hypot(b.x-a.x,b.y-a.y)),yaw,'ZYX')
    frame.updateMatrix()
  }

  const transform = new Matrix4(), color = new Color()
  function box(paint:number,x:number,y:number,z:number,l:number,w:number,h:number) {
    transform.makeScale(l,w,h).setPosition(x,y,z).premultiply(frame.matrix)
    fleet.setMatrixAt(fleet.count,transform)
    fleet.setColorAt(fleet.count++,color.setHex(paint))
  }

  function update(time: number) {
    if (previous === time) return
    previous = time
    const {blade,cover,cars,cleared} = trafficAt(time,length)
    const working = time>=9 && cleared<1
    bank.visible = cover>0
    for (let i=0; i<size; i++) {
      const m = start+Math.floor(i/cols)
      const edge = Math.abs(i%cols-8)/8
      const pushed = Math.max(0,Math.min(1,blade-m))
      const berm = Math.max(0,(edge-.66)*3)
      const taper = Math.min(1,(m-start)/2,(end-m)/2,(1-edge)*8)
      const rise = depths[i]*cover*taper*(1-pushed+1.75*pushed*berm)
      xyz.setZ(i,base[i]+rise-.035)
    }
    xyz.needsUpdate = true

    pose(blade-4.2-Math.max(0,4-time)**2*.54,0)
    loader.body.visible = blade-4.2<length+3
    loader.body.position.copy(frame.position)
    loader.body.quaternion.copy(frame.quaternion)
    spray.visible = working
    if (working) {
      pose(blade,0)
      for (let i=0;i<spray.count;i++) {
        const t = (time*1.6+i*.618)%1, side = i%2 ? 1 : -1
        const r = .06+.04*(i%4)
        transform.makeScale(r,r,r).setPosition(Math.sin(i*9)*.6-t,
          side*(.7+t*width*.42), .65+(5+i%6)*t*(1-t)).premultiply(frame.matrix)
        spray.setMatrixAt(i,transform)
      }
      spray.instanceMatrix.needsUpdate = true
    }

    fleet.count = 0
    cars.forEach(({distance,stopped},i)=>{
      if (distance<0 || distance>length+2) return
      pose(distance, Math.max(0,width/4-.65)*Math.max(0,1-Math.max(0,distance-start+10)/10))
      box(0x303d45,0,0,.15,4.5,1.99,.08)
      box(paints[i],0,0,.65,4.3,1.88,.81)
      box(0x183244,-.15,0,1.26,2.7,1.69,.63)
      box(paints[i],-.15,0,1.59,2.4,1.72,.12)
      for (const side of [-1,1]) {
        for (const axle of [-1,1]) box(0x121920,axle*1.38,side*.88,.33,.71,.26,.68)
        box(stopped ? 0xff100a : 0x7b1811,-2.14,.67*side,.85,.14,.46,.27)
        box(0xfff6c7,2.14,.67*side,.85,.14,.46,.24)
      }
    })
    fleet.instanceMatrix.needsUpdate = true
    if (fleet.instanceColor) fleet.instanceColor.needsUpdate = true
  }

  return {section,align,update,dispose(){
    scene.remove(root)
    loader.dispose()
    for (const part of [fleet,spray,bank]) {
      part.geometry.dispose()
      part.material.dispose()
    }
    fleet.dispose()
    spray.dispose()
  }}
}
