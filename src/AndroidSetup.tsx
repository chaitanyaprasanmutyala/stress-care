import { useEffect, useState } from "react";
import { BellRing, AlarmClock, Check } from "lucide-react";
import { Dialog } from "./Common";
import { android } from "./android";

export function AlarmPermissions() {
  const [, refresh] = useState(0);
  useEffect(() => {
    const update = () => refresh(n => n+1);
    window.addEventListener("alarmaccess",update);
    return () => window.removeEventListener("alarmaccess",update);
  },[]);
  if (!android) return null;
  const exact = android.exact(), alerts = android.alerts();
  return <>
    <p>Let Android ring your timer even when the screen is locked.</p>
    <button className="outline" disabled={exact} onClick={() => android?.allowAlarms()}>
      {exact ? <Check/> : <AlarmClock/>}
      {exact ? "Precise alarms on" : "Allow alarms & reminders"}
    </button>
    <button className="outline" disabled={alerts} onClick={() => android?.allowNotifications()}>
      {alerts ? <Check/> : <BellRing/>}
      {alerts ? "Notifications on" : "Allow notifications"}
    </button>
    <small>{!exact ? "Without alarm access, timers may ring late. " : ""}
      Use your phone’s alarm volume for the bell. Notifications let you stop it from the lock screen.</small>
    {!android.volume() && <small role="alert">Your alarm volume is at zero.</small>}
  </>;
}

export function AndroidSetup() {
  const [open,setOpen] = useState(() => Boolean(android && !localStorage.getItem("stresscare.setup")));
  function close() {
    localStorage.setItem("stresscare.setup","done");
    setOpen(false);
  }
  if (!open) return null;
  return <Dialog title="Timer alerts" close={close}>
    <AlarmPermissions/>
    <button className="primary" onClick={close}>Continue</button>
    <small>You can change these settings later using the bell beside any timer.</small>
  </Dialog>;
}

export function AndroidBackup() {
  const [message, setMessage] = useState("");
  const keys = ["journal","focus","kit","activities"];
  const records = () => Object.fromEntries(keys.map(k => [k,JSON.parse(localStorage.getItem("stresscare."+k)||"[]")]));
  useEffect(() => {
    function receive(event: Event) {
      try {
        const data = JSON.parse((event as CustomEvent).detail);
        const {journal,focus,kit,activities} = data.records;
        const str = (v:unknown) => typeof v==="string";
        const num = (v:unknown) => typeof v === "number" && Number.isFinite(v) && v >= 0;
        if (data.version!==1 || ![journal,focus,kit,activities].every(Array.isArray)
          || !journal.every((v:any)=>num(v.time)&&Number.isInteger(v.mood)&&v.mood>=0&&v.mood<=4&&str(v.note))
          || !focus.every((v:any)=>num(v.time)&&num(v.seconds)&&num(v.breaks)&&str(v.task))
          || !kit.every((v:any)=>[v.id,v.category,v.name,v.description].every(str)&&num(v.art))
          || !activities.every((v:unknown)=> str(v) && ["Music","Reading","Breathing","Quiet Time","Walking","Stretching","Meditation","Nature","Hydration","Drawing","Eye Rest","Gratitude"].includes(String(v))))
          throw new Error();
        if (!window.confirm("Replace your journal, focus history, saved activities and Calm Kit with this backup?")) return;
        const previous = records();
        try {
          for (const key of keys) localStorage.setItem("stresscare."+key,JSON.stringify(data.records[key]));
        } catch (error) {
          for (const key of keys) localStorage.setItem("stresscare."+key,JSON.stringify(previous[key]));
          throw error;
        }
        location.reload();
      } catch {setMessage("Could not restore this backup. Choose a STRESSCARE backup file.");}
    }
    window.addEventListener("stresscare-restore",receive);
    return () => window.removeEventListener("stresscare-restore",receive);
  },[]);
  if(!android)return null;
  return <>
    <h3>Personal backup</h3>
    <small>Includes your journal, focus history, activities and Calm Kit. Files are readable by anyone with access. Choose a private folder.</small>
    <div className="row">
      <button className="outline" onClick={()=>android?.saveBackup(JSON.stringify({version:1,records:records()}))}>Save backup</button>
      <button className="outline" onClick={()=>android?.importBackup()}>Restore</button>
    </div>
    {message && <small role="alert">{message}</small>}
  </>;
}
