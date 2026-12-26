// Persist only the date and its last acknowledged value, never the rest of the organizer.
export type Start = string | null
export type StartState = {value:Start; base:Start}
export type Organizer = {revision:number; start:Start; reminders:unknown[]; countdowns:unknown[]}
type Access = {
  read:()=>Promise<Organizer>
  write:(doc:Organizer)=>Promise<unknown>
  choose:(local:Start,cloud:Start)=>Promise<Start>
  current:()=>boolean
}

export async function syncStart(state:StartState, access:Access):Promise<StartState|undefined> {
  for(let attempt=0;attempt<3 && access.current();attempt++){
    const cloud=await access.read()
    if(!access.current())return
    const local=state.value
    if(local===state.base || local===cloud.start) return {value:cloud.start,base:cloud.start}
    if(cloud.start!==state.base){
      const choice=await access.choose(local,cloud.start)
      if(!access.current())return
      if(choice===cloud.start)return {value:choice,base:choice}
    }
    try {
      // On a concurrent reminder change re-read the complete envelope before retrying.
      await access.write({...cloud,start:local})
      return {value:local,base:local}
    } catch(error) {
      if((error as {status?:number})?.status!==409) throw error
    }
  }
  if(access.current())throw Error('date sync busy')
}
