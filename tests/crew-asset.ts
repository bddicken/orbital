import {CrewRig} from '../src/crew/rig'
import {CrewStation,type WorkSite} from '../src/crew/station'
import {Operator} from '../src/crew/operator'
import {modules} from '../src/station/layout'
import type {Interior} from '../src/station/interior'
import {crewModel} from '../tools/crew/load'
export {crewModel}

export async function stationOperators(interior:Interior,compact=false){
  const jobs:Operator[]=[]
  for(const [id,group] of interior.cabins){
    const desk=group.userData.desk as WorkSite|undefined
    if(!desk)continue
    const rig=new CrewRig(await crewModel(desk.person,compact))
    const job=new Operator(rig,new CrewStation(modules[id],desk))
    job.update(0)
    jobs.push(job)
  }
  return jobs
}
