// This module is also used by the WeChat build. Never assign colors by rank.
export const palette = [
  ["#94DFCC","#20574F"], ["#A4D6FA","#264E71"],
  ["#FFD2AE","#804529"], ["#CABBF4","#503976"],
  ["#F6BACC","#77384D"], ["#C2E3A2","#365427"],
  ["#A3E3E9","#225866"], ["#F6E39F","#675115"],
  ["#A4B9ED","#334878"], ["#DEB2E4","#623B69"],
  ["#81C7B3","#16493F"], ["#F3B79E","#6C3A28"],
] as const;

type Event = { taskId?:number|null; subjectId?:number|null; title?:string|null; notes?:string|null; duration:number; timestamp:number };
type Named = {id:number;name:string;color?:string;archived?:boolean};
type Slice<T> = {
  id:string; name:string; minutes:number; count:number; color:string; ink:string;
  start:number; end:number; records:T[];
};

// Use the same resolved label for totals, drill-down and color across task IDs.
function itemName(row:Event, titles:Map<number,string>, legacy:Map<number,string>){
  const title=row.title?.trim();
  if(row.subjectId!=null && legacy.get(row.subjectId)?.trim()) return legacy.get(row.subjectId)!.trim();
  if(row.taskId!=null) return titles.get(row.taskId)?.trim() || title || "任务专注";
  if(row.subjectId!=null) return legacy.get(row.subjectId)?.trim() || title || "历史专注";
  return title || row.notes?.trim().match(/^(?:自由专注|背诵|刷题|真题模拟)：(.+)$/s)?.[1]?.trim() || "自由专注";
}

export function itemNames(subjects:Named[]=[], tasks:{id:number;title:string}[]=[]){
  const titles=new Map(tasks.map(t=>[t.id,t.title]));
  const legacy=new Map(subjects.map(s=>[s.id,s.name]));
  return (row:Event)=>itemName(row,titles,legacy).replace(/\s+/g," ");
}

export function itemNote(row:Event, title:string){
  const note=row.notes?.trim();
  const text=note?.replace(/^(自由专注|背诵|刷题|真题模拟)：/,"").trim().replace(/\s+/g," ");
  return text===title ? null : note;
}

export function itemColor(name:string){
  let hash=2166136261;
  for(let i=0;i<name.length;i++) hash=Math.imul(hash^name.charCodeAt(i),16777619);
  return palette[((hash^(hash>>>8))>>>0)%palette.length];
}

export function distribution<T extends Event>(rows:T[], subjects:Named[]=[],tasks:{id:number;title:string}[]=[]){
  const resolve=itemNames(subjects,tasks);
  const colors=new Map(subjects.map(s=>[s.name.trim().replace(/\s+/g," "),s.color]));
  const map=new Map<string,Slice<T>>();
  for(const row of rows){
    const name=resolve(row);
    let item=map.get(name);
    if(!item){
      const [color,ink]=palette.find(p=>p[0]===colors.get(name)) ?? itemColor(name);
      item={id:name,name,minutes:0,count:0,color,ink,start:0,end:0,records:[]};
      map.set(name,item);
    }
    item.minutes+=row.duration;
    item.records.push(row);
    item.count++;
  }
  const slices=Array.from(map.values()).sort((a,b)=>b.minutes-a.minutes);
  let n=0;
  for(const item of slices){item.start=n;n+=item.minutes;item.end=n}
  return slices;
}

// Estimate occupied time backwards from completion, splitting at each Beijing hour.
export function addHours(hours:number[],stamp:number,minutes:number){
  let end=stamp/60000+480;
  while(minutes>0){
    const hour=Math.ceil(end/60)-1;
    const used=Math.min(minutes,end-hour*60);
    if(used<=0)break;
    hours[(hour%24+24)%24]+=used;
    minutes-=used;end=hour*60;
  }
}
export function totals(rows: Event[],today:number){
  const byTask=new Map<number,{minutes:number;count:number;today:number}>();
  let minutes=0,count=0,longest=0,total=0,first=today;
  for(const row of rows){
    const day=Math.floor((row.timestamp+28800000)/86400000);
    const current=day===today;
    total+=row.duration;first=Math.min(first,day);
    if(current){minutes+=row.duration;count++;longest=Math.max(longest,row.duration)}
    if(row.taskId==null)continue;
    const item=byTask.get(row.taskId)??{minutes:0,count:0,today:0};
    item.minutes+=row.duration;item.count++;
    if(current)item.today+=row.duration;
    byTask.set(row.taskId,item);
  }
  return {byTask,minutes,count,longest,total,avg:total/(today-first+1)};
}
export function shortTime(n:number){
  const m=Math.round(n);
  return m<60?m+"分":Math.floor(m/60)+"小时"+(m%60?m%60+"分":"");
}
