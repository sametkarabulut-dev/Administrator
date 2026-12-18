import {useLayoutEffect, useRef} from 'react'
import type {Map as CityMap} from 'maplibre-gl'
import {BoxGeometry, CylinderGeometry, DirectionalLight, Group, HemisphereLight, Mesh,
  MeshStandardMaterial, OrthographicCamera, Scene, SphereGeometry, WebGLRenderer} from 'three'
import type {XY} from './province'

type Kind = 'loader' | 'ambulance'
const steel = 0x243143, glass = 0x195276, yellow = 0xffb200, red = 0xe31229

// Yerel +X aracın önü, +Z yukarı. Tekerlekler Y ekseni etrafında döner.
export function model(kind:Kind) {
  const body = new Group()
  const cube = new BoxGeometry()
  const cylinder = new CylinderGeometry(.5,.5,1,20)
  const snow = new SphereGeometry(1,10,6)
  const paints = new Map<number,MeshStandardMaterial>()
  function part(color:number,x:number,y:number,z:number,l:number,w:number,h:number,round=false) {
    if (!paints.has(color)) paints.set(color,new MeshStandardMaterial({color}))
    const item = new Mesh(round ? cylinder : cube, paints.get(color)!)
    item.scale.set(l,w,h)
    item.position.set(x,y,z)
    body.add(item)
    return item
  }
  const loader = kind==='loader'
  const radius = loader ? .8 : .46
  for (const side of [-1,1]) for (const axle of [-1,1]) {
    const x = axle*(loader ? 1.55 : 1.95)
    const y = side*1.03
    part(0x121923,x,y,radius,radius*2,.56,radius*2,true)
    part(loader ? yellow : 0xbac4ca,x,y*1.04,radius,radius,.59,radius,true)
    part(steel,x,y*1.07,radius,radius*.4,.6,radius*.4,true)
  }
  if (loader) {
    part(steel,0,0,1,5.1,1.7,.62)
    part(yellow,-1.86,0,1.74,1.95,2,1.08)
    part(steel,-2.86,0,1.78,.1,1.72,.64)
    part(yellow,-.1,0,1.65,1.68,1.92,.82)
    part(glass,-.1,0,2.62,1.48,1.76,1.23)
    part(steel,-.1,0,3.28,1.86,2,.15)
    part(0xff7200,-.12,0,3.52,.32,.32,.35)
    part(steel,-1.4,.6,2.65,.15,.15,1.08)
    for (const side of [-1,1]) {
      for (const x of [-.85,.65]) part(yellow,x,side*.87,2.65,.12,.12,1.28)
      part(yellow,1.88,side*.79,1.36,2.84,.27,.38).rotation.y=.43
      part(steel,1.98,side*.61,1.58,2.4,.16,.16).rotation.y=.38
      part(yellow,3.43,side*1.48,.61,1.15,.13,1.09).rotation.y=.25
    }
    part(yellow,3.05,0,.77,.22,3,1.45).rotation.y=.25
    part(yellow,3.55,0,.16,1.42,3,.22)
    part(steel,4.22,0,.12,.22,3.1,.15)
    paints.set(0xe3f2ff,new MeshStandardMaterial({color:0xe3f2ff,flatShading:true}))
    for (let i=-2;i<=2;i++) {
      const drift=new Mesh(snow,paints.get(0xe3f2ff))
      drift.position.set(4.1+.12*Math.abs(i),i*.68,.31)
      drift.scale.set(.62,.72,.86-.17*Math.abs(i))
      body.add(drift)
    }
    body.position.x=-.55
  } else {
    part(steel,0,0,.62,6,2.03,.47)
    part(0xffffff,-.97,0,1.77,4.12,2.34,2.17)
    part(0xf2f5fa,2.01,0,1,1.96,2.12,.88)
    part(glass,1.77,0,1.92,1.38,2.04,.97)
    part(0xffffff,1.72,0,2.42,1.49,2.14,.16)
    part(steel,3.02,0,1,.1,1.3,.46)
    part(red,0,0,1.24,6.11,2.38,.34)
    for (const side of [-1,1]) {
      part(red,-1,1.18*side,2.12,1,.045,.32)
      part(red,-1,1.18*side,2.12,.32,.045,1)
      part(0x008dff,1.7,.62*side,2.65,.44,.84,.26)
      part(0xfff7bd,3.03,.83*side,1.05,.14,.4,.22)
      part(red,-3.04,.92*side,1.02,.12,.33,.54)
    }
    part(red,-1,0,2.87,1.62,.48,.08)
    part(red,-1,0,2.87,.48,1.62,.08)
  }
  return {body,dispose(){ cube.dispose(); cylinder.dispose(); snow.dispose(); paints.forEach(m=>m.dispose()) }}
}

// Ekran boyutu sabit kalır. Harita açısı değiştikçe modelin bakışı da değişir.
export function Vehicle({map,kind,center,angle}:{map:CityMap,kind:Kind,center:XY,angle:number}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const draw = useRef<(point:XY,orientation:number)=>void>(()=>{})
  useLayoutEffect(()=>{
    const el=canvas.current!
    const renderer=new WebGLRenderer({canvas:el,alpha:true,antialias:true})
    renderer.setSize(216,216,false)
    const scene=new Scene()
    const camera=new OrthographicCamera(-5,5,5,-5,.1,80)
    camera.up.set(0,0,1)
    const vehicle=model(kind)
    const pivot=new Group()
    pivot.add(vehicle.body)
    const sun=new DirectionalLight(0xfff3d7,2.3)
    sun.position.set(4,-7,9)
    scene.add(new HemisphereLight(0xffffff,0xb9c9e0,1.85),sun,pivot)
    let lastAngle=NaN, lastPitch=NaN
    draw.current=(point,orientation)=>{
      const {x,y}=map.project(point)
      const scale=Math.min(1,Math.max(.42,2**(map.getZoom()-15.5)))
      el.style.transform='translate3d('+x+'px,'+y+'px,0) translate(-50%,-50%) scale('+scale+')'
      const pitch=Math.max(1,map.getPitch())*Math.PI/180
      const yaw=orientation+map.getBearing()*Math.PI/180
      if(yaw===lastAngle && pitch===lastPitch) return
      lastAngle=yaw
      lastPitch=pitch
      pivot.rotation.z=yaw
      camera.position.set(0,-18*Math.sin(pitch),18*Math.cos(pitch))
      camera.lookAt(0,0,0)
      renderer.render(scene,camera)
    }
    return ()=>{vehicle.dispose();renderer.dispose()}
  },[map,kind])
  useLayoutEffect(()=>{
    const update=()=>draw.current(center,angle)
    update()
    map.on('move',update)
    map.on('idle',update)
    return ()=>{ map.off('move',update);map.off('idle',update) }
  },[map,kind,center,angle])
  return <canvas ref={canvas} role="img" aria-label={kind==='loader'?'Kar temizleme kepçesi':'Ambulans'}
    style={{position:'absolute',left:0,top:0,width:108,height:108,pointerEvents:'none',filter:'drop-shadow(2px 4px 3px #0b213999)'}}/>
}
