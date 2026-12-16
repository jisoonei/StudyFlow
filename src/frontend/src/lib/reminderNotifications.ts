import type { Reminder } from "./reminders";
let audio: AudioContext | null = null;
export function notificationPermission(): NotificationPermission | "unsupported" {
  return typeof Notification === "undefined" || !window.isSecureContext ? "unsupported" : Notification.permission;
}
export async function requestReminderPermission() {
  if(notificationPermission()==="unsupported") return "unsupported" as const;
  try {return await Notification.requestPermission();} catch {return "unsupported" as const;}
}
export function showReminderNotification(r: Pick<Reminder,"title"|"message">, tag: string): boolean {
  if(notificationPermission()!=="granted") return false;
  try {
    const n = new Notification(r.title,{body:r.message || "学习提醒时间到了",tag});
    n.onclick = () => {window.focus();n.close();};
    return true;
  } catch {return false;}
}
export async function playReminderSound(unlock = false): Promise<boolean> {
  try {
    if(!audio && unlock) audio = new AudioContext();
    if(!audio) return false;
    if(unlock && audio.state==="suspended") await audio.resume();
    if(audio.state!=="running") return false;
    [660,880,660].forEach((frequency,i)=>{
      const o=audio!.createOscillator(),g=audio!.createGain(),t=audio!.currentTime+i*.18;
      o.frequency.value=frequency;g.gain.setValueAtTime(.0001,t);
      g.gain.exponentialRampToValueAtTime(.065,t+.025);g.gain.exponentialRampToValueAtTime(.0001,t+.16);
      o.connect(g);g.connect(audio!.destination);o.start(t);o.stop(t+.17);
    });
    return true;
  }catch{return false;}
}
