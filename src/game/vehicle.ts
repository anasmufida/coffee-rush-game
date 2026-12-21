import {driving} from './driving.ts'
import {World, Vec2, Box, Circle, Chain, WheelJoint, Polygon} from 'planck'

export type Van = {
  liftScale:number, diveScale:number, spinDrag:number, rearDrive:number, response:number, grip:number, braking:number, centerX:number, centerY:number,
  torque?:number, id:string, name:string, power:number, speed:number, mass:number, hz:number,
  damping:number, stability:number, radius:number, wheelbase:number, clearance:number
}
export const dt=1/60
export function validateVan(value:unknown): asserts value is Van {
  const v=value as Van
  if (!v || !v.id || !v.name ||
    ![v.liftScale,v.diveScale,v.spinDrag,v.rearDrive,v.response,v.grip,v.braking,v.power,v.speed,v.mass,v.hz,v.damping,v.radius,v.wheelbase,v.clearance]
      .every(n=>Number.isFinite(n)&&n>0) ||
    !Number.isFinite(v.centerX)||!Number.isFinite(v.centerY)||
    v.rearDrive>1||Math.abs(v.centerX)>.32||v.centerY<-.35||v.centerY>.38||
    !Number.isFinite(v.stability)||v.stability<0||v.stability>1 ||
    v.wheelbase<=v.radius*2 || v.wheelbase>3.5 || v.radius>0.5 ||
    v.hz>15 || v.damping>1 || v.clearance>0.5)
    throw new Error('Profil kendaraan tidak valid.')
}

export function createRig(v:Van, path:{x:number,y:number}[], drop=0,drag=1,friction:number|number[]=1.25,tune=driving,
  zones:{start:number,end:number,passDrag?:number}[]=[],mudDrag=0) {
  validateVan(v)
  const world=new World(Vec2(0,-9.81))
  world.setAutoClearForces(false)
  const ground=world.createBody()
  const road=ground.createFixture(new Chain(path.slice().reverse()),{
    friction:typeof friction==='number'?friction:friction[0]
  })
  // Friction belongs to the physical edge. Keep one continuous reversed chain.
  if(Array.isArray(friction))world.on('pre-solve',contact=>{
    const a=contact.getFixtureA(),b=contact.getFixtureB()
    if(a!==road&&b!==road)return
    const edge=a===road?contact.getChildIndexA():contact.getChildIndexB()
    const mu=friction[path.length-2-edge]
    contact.setFriction(Math.sqrt(mu*(a===road?b:a).getFriction()))
  })
  ground.createFixture(new Box(0.3,2,Vec2(-4,1),0))
  const r=v.radius, axle=r+0.03+drop
  const body=world.createDynamicBody({position:Vec2(0,axle+0.62), angularDamping:tune.angularDrag*v.stability*v.spinDrag,bullet:true})
  const low=v.clearance-r-0.62+0.025
  const shape=new Polygon([Vec2(-1.98,low),Vec2(1.98,low),Vec2(1.91,0.15),
    Vec2(1.31,0.97),Vec2(-1.91,0.97)])
  body.createFixture(shape,{density:1,friction:0.45})
  const mass=v.mass*0.92
  body.setMassData({mass,center:Vec2(v.centerX,v.centerY),I:mass*tune.pitchRadiusSq})
  const wheels=[-1,1].map(side=>{
    const pos=Vec2(side*v.wheelbase/2,axle)
    const wheel=world.createDynamicBody({position:pos,bullet:true})
    wheel.createFixture(new Circle(r),{density:0.04*v.mass/(Math.PI*r*r),friction:v.grip})
    // Planck uses the reduced mass of the two bodies. The configured ride
    // frequency refers to the sprung mass supported by each axle.
    const reduced=1/(1/wheel.getMass()+1/mass+(pos.x-v.centerX)**2/(mass*tune.pitchRadiusSq))
    const scale=Math.sqrt(mass/2/reduced)
    const joint=world.createJoint(new WheelJoint({frequencyHz:v.hz*scale,dampingRatio:v.damping*scale},
      body,wheel,pos,Vec2(0,1)))!
    return {wheel,joint}
  })
  function contact(part:typeof body){
    for(let edge=part.getContactList();edge;edge=edge.next)
      if(edge.other===ground && edge.contact.isTouching())return true
    return false
  }
  const grounded=()=>wheels.some(w=>contact(w.wheel))
  const chassis=()=>contact(body)
  let braking=false,throttle=0,driveTorque=0,airTime=0,impact=0
  function step(gas:boolean, brake:boolean){
    braking=brake
    throttle=gas&&!brake?Math.min(1,throttle+dt/v.response):0
    const vel=body.getLinearVelocity()
    const speed=Math.hypot(vel.x,vel.y)
    const force=Math.min((v.torque??v.mass*6.2*r)/r,v.power*1000/Math.max(speed,1))
    driveTorque=force*throttle*r
    const air=!grounded()&&!chassis()
    for(const [i,{joint,wheel}] of wheels.entries()){
      // Rolling moment opposing wheel spin on soft ground, faded near rest.
      if(zones.length){
        const x=wheel.getPosition().x
        const zone=zones.find(p=>x>=p.start&&x<p.end)
        if(zone&&contact(wheel)){
          // The pass resists even slow climbs. Mud retains its 1 m/s fade.
          const fadeSpeed=zone.passDrag ? .02 : 1
          const rolling=(zone.passDrag??mudDrag)*v.mass*9.81*.5*r
          wheel.applyTorque(-rolling*Math.tanh(wheel.getAngularVelocity()*r/fadeSpeed),true)
        }
      }
      joint.enableMotor(brake||throttle>0)
      joint.setMotorSpeed(brake?0:-v.speed/r)
      const rear=brake?1-tune.brakeFront:v.rearDrive
      joint.setMaxMotorTorque((brake?v.mass*v.braking*r:driveTorque)*(i===0?rear:1-rear))
    }
    body.applyForceToCenter(Vec2(-drag*vel.x*(28+speed*1.8),0),true)
    if(air&&(gas||brake)){
      // Reduce sustained pitch on longer jumps without tracking a target angle.
      const accel=brake?-tune.airBrake*v.diveScale:tune.airGas*v.liftScale
      const rate=body.getAngularVelocity()*Math.sign(accel)
      body.applyTorque(body.getInertia()*accel*Math.max(0,1-Math.max(0,rate)/tune.assistRate),true)
    }
    const vy=vel.y
    // Split each 60 Hz tick to keep wheel anchors aligned on steep landings.
    world.step(dt/2,12,6)
    world.step(dt/2,12,6)
    world.clearForces()
    const flying=!grounded()&&!chassis()
    if(!flying&&airTime>0)impact=Math.max(0,body.getLinearVelocity().y-vy)
    airTime=flying?airTime+dt:0
  }
  return {world,body,vertices:shape.m_vertices,wheels,step,grounded,contact,chassis,
    get braking(){return braking},get airTime(){return airTime},get impact(){return impact},
    get throttle(){return throttle},get driveTorque(){return driveTorque}}
}

export function fixedClock(step:()=>void){
  let pending=0
  return (elapsed:number)=>{
    pending+=Math.min(elapsed/1000,dt*4)
    while(pending>=dt-1e-10){step();pending-=dt}
  }
}
