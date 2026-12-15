import {useState} from "react";
import {Ellipsis, MessageCircle, Pencil, PencilLine, Pin, Search, Settings2, Trash2, X} from "lucide-react";
import {Sheet,SheetTitle,SheetDescription,SheetContent} from "@/components/ui/sheet";
import {toast} from "sonner";
import {accountScopedKey} from "../lib/account";
import {groupThreads,storeThread,updateThread,threadTitle,type Thread} from "../lib/companion/history";
import "./conversationDrawer.css";

type Props={
  items:Thread[]; active:string; historyKey:string|null; enabled:boolean;
  close:()=>void; select:(item?:Thread)=>void; refresh:()=>void; toggle:(value:boolean)=>void;
};
export default function ConversationDrawer({items,active,historyKey,enabled,close,select,refresh,toggle}:Props){
  const [query,setQuery]=useState("");
  const [edit,setEdit]=useState<{id:string;mode:"menu"|"name"|"delete"}>();
  const [settings,setSettings]=useState(false);
  const groups=groupThreads(items,query);
  function change(fn:(key:string)=>void){
    if(!historyKey || historyKey!==accountScopedKey("studyflow:chat:v1")) return close();
    try { fn(historyKey); setEdit(undefined); refresh(); return true; }
    catch { toast.error("无法更新本机记录，请重新打开历史对话。"); }
  }
  return <Sheet open onOpenChange={visible=>{if(!visible)close();}}>
    <SheetContent side="left" className="sf-drawer" onOpenAutoFocus={e=>{e.preventDefault();e.currentTarget instanceof HTMLElement && e.currentTarget.focus();}}>
      <SheetTitle className="sf-drawer-title">历史对话</SheetTitle>
      <SheetDescription className="sr-only">搜索并打开保存在本机的对话</SheetDescription>
      <div className="sf-find"><Search size={18}/><input type="search" aria-label="搜索对话" placeholder="搜索标题或聊天内容" value={query}
        onChange={e=>{setQuery(e.target.value);setEdit(undefined);}}/>
        {query&&<button aria-label="清除搜索" onClick={()=>setQuery("")}><X size={16}/></button>}
      </div>
      <button className="sf-write" onClick={()=>select()}><PencilLine size={18}/>新对话</button>
      <div className="sf-list" key={query}>
        {!groups.length && <div className="sf-no-chat"><MessageCircle size={28}/><strong>{query.trim()?"没有匹配的对话":items.length?"暂无结果":"还没有历史对话"}</strong>
          <span>{query.trim()?"换个关键词试试":enabled?"和小水獭聊过的内容会出现在这里":"本机保存已关闭"}</span></div>}
        {groups.map(([heading,rows])=><section key={heading}>
          <h3>{heading}</h3>
          {rows.map(item=>{
            const title=threadTitle(item);
            const mode=edit?.id===item.id?edit.mode:undefined;
            const line=(query.trim()?item.lines.find(l=>l.text.toLowerCase().includes(query.trim().toLowerCase())):item.lines[item.lines.length-1])?.text;
            return <div key={item.id} className="sf-thread" data-active={item.id===active}>
              <div className="sf-thread-line">
                <button className="sf-thread-select" onClick={()=>item.id===active?close():select(item)} aria-current={item.id===active?"true":undefined}>
                  <strong>{title}</strong>{line&&line!==title&&<small>{line}</small>}
                </button>
                <button className="sf-thread-more" aria-label={"管理对话 "+title} aria-expanded={!!mode}
                  onClick={()=>setEdit(mode?undefined:{id:item.id,mode:"menu"})}><Ellipsis size={19}/></button>
              </div>
              {mode==="menu"&&<div className="sf-thread-menu">
                <button onClick={()=>{if(!item.pinned&&items.filter(t=>t.pinned).length>=19)return toast.info("请先取消一条置顶。");
                  change(key=>updateThread(key,item.id,{pinned:!item.pinned}));}}><Pin size={14}/>{item.pinned?"取消置顶":"置顶"}</button>
                <button onClick={()=>setEdit({id:item.id,mode:"name"})}><Pencil size={14}/>改名</button>
                <button onClick={()=>setEdit({id:item.id,mode:"delete"})}><Trash2 size={14}/>删除</button>
              </div>}
              {mode==="name"&&<form className="sf-edit" onSubmit={e=>{
                e.preventDefault();
                const name=String(new FormData(e.currentTarget).get("name")).trim();
                if(name)change(key=>updateThread(key,item.id,{name}));
              }}><input name="name" autoFocus required pattern=".*\S.*" defaultValue={title.slice(0,60)} maxLength={60} aria-label="对话名称"/>
                <button type="button" onClick={()=>setEdit(undefined)}>取消</button><button>保存</button></form>}
              {mode==="delete"&&<div className="sf-edit"><span>删除后无法恢复</span>
                <button onClick={()=>setEdit(undefined)}>取消</button>
                <button onClick={()=>{if(change(key=>storeThread(key,item.id,[])) && item.id===active)select();}}>确认删除</button></div>}
            </div>;
          })}
        </section>)}
      </div>
      <footer>
        <button onClick={()=>setSettings(!settings)} aria-expanded={settings}><Settings2 size={17}/>对话设置<small>{enabled?"仅本机保存":"保存已关闭"}</small></button>
        {settings&&<><p>每个账号最多保存 20 段，每段保留最近 60 条文字。切换开关会开始新对话。</p>
          <label><input type="checkbox" checked={enabled} onChange={e=>{
            const value=e.target.checked;
            if(change(key=>{if(value)localStorage.removeItem(key+":off");else localStorage.setItem(key+":off","1");}))
            toggle(value);
          }}/>保存新对话</label></>}
      </footer>
    </SheetContent>
  </Sheet>
}
