// Render the app's three original timer tones as PCM for Android's alarm stream.
import { mkdirSync, writeFileSync } from "node:fs";
const dir = new URL("./app/build/generated/sounds/raw/", import.meta.url);
mkdirSync(dir,{recursive:true});
for (const [name, notes] of Object.entries({
  chime:[523.25,659.25,784], bell:[330,495], birds:[1350,1620,1410],
})) {
  const rate = 24000, bird = name==="birds", n = rate * 4;
  const data=Buffer.alloc(44+n*2);
  data.write("RIFF"); data.writeUInt32LE(data.length-8,4); data.write("WAVEfmt ",8);
  data.writeUInt32LE(16,16); data.writeUInt16LE(1,20); data.writeUInt16LE(1,22);
  data.writeUInt32LE(rate,24); data.writeUInt32LE(rate*2,28);
  data.writeUInt16LE(2,32); data.writeUInt16LE(16,34);
  data.write("data",36); data.writeUInt32LE(n*2,40);
  for(let i=0;i<n;i++){
    let sample=0;
    notes.forEach((hz,k)=>{
      const t=i/rate-k*(bird?.21:.29), len=bird?.19:1.55;
      if(t<0||t>len)return;
      const amp=Math.min(1,t/.035)*Math.exp(-6*t/len);
      const phase=hz*t*(bird?1+1.4*t:1)*2*Math.PI;
      sample+=amp*(Math.sin(phase)+.11*Math.sin(2*phase));
    });
    data.writeInt16LE(Math.round(sample*(bird?9000:17200)),44+2*i);
  }
  writeFileSync(new URL(name+".wav",dir),data);
}
