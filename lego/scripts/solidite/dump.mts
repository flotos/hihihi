import {loadModel} from '../../src/load.ts'
import {findPart,studCells,underCells,overhangCells,footprint} from '../../src/catalog.ts'
import {buildSteps,stepReport,formatStepReport} from '../../src/steps.ts'
import {validate} from '../../src/validate.ts'
import fs from 'node:fs'
const m:any=await loadModel(process.argv[2])
const model=m.placements?m:m.build?.()??m.model
const steps=buildSteps(model)
const stepOf=new Map<any,number>();steps.forEach((s,i)=>s.forEach(p=>stepOf.set(p,i+1)))
const parts:any={}
const {PARTS}=await import('../../src/catalog.ts')
for(const p of PARTS) parts[p.id]={fam:p.family,h:p.h,rots:[0,90,180,270].map((r:any)=>({w:footprint(p,r).w,d:footprint(p,r).d,studs:studCells(p,r),under:underCells(p,r),over:overhangCells(p,r)}))}
fs.writeFileSync(process.argv[3],JSON.stringify({parts,placements:model.placements.map((p:any)=>({...p,st:stepOf.get(p)}))}))
console.log(formatStepReport(stepReport(model)))
const r=validate(model);console.log(r.ok,r.stats,r.warnings.map(w=>w.message.slice(0,300)))
