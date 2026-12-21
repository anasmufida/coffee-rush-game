import {height} from '../src/game/terrain.ts'
import {slope} from '../src/game/course.ts'

// One digital decision per 150 ms, no analog input or changes to the rig.
export function pedals(r,t,mode='recommended'){
  const {rig,path,state}=r,b=rig.body,x=b.getPosition().x
  const u=state.speed/3.6,angle=Math.atan2(Math.sin(b.getAngle()),Math.cos(b.getAngle()))
  const grade=slope(path,x),down=height(path,x+10)-height(path,x+2)<-1
  const air=!rig.grounded(),pitch=angle+.24*b.getAngularVelocity()
  const correction=()=>[pitch<-.22,pitch>.28]
  switch(mode){
    case 'full':return [true,false]
    case 'pulse':return [t%90<72,false]
    case 'controlled':return [u<10,false]
    case 'braking':return [u<(down?8:12),!air&&down&&u>9]
    case 'air':return air?correction():[true,false]
    case 'aggressive':return [t%180<162,t%180>=162]
    case 'poor':return [!air,air]
    case 'balanced':{
      if(air)return correction()
      const pass=r.terrain?.parts.find(p=>p.kind==='pass')
      if(!pass||x>pass.end+3)return [u<6,u>8]
      return pedals(r,t,'recommended')
    }
    default:{
      if(air)return correction()
      const target=grade>24?12:down?7:8.5
      return [u<target,u>target+1]
    }
  }
}
