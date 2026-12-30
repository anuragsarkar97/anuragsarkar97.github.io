// Follow a pasted reference without sending it to the recognizer or editing its output.
const words = s => s.toLowerCase().replace(/['’]/g,'').match(/[a-z0-9]+/g) || [];
export function follower(text) {
  const lines=text.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
  const all=[],lookup=new Map();
  lines.forEach((s,line)=>words(s).forEach(w=>{
    if(!lookup.has(w))lookup.set(w,[]);
    lookup.get(w).push(all.length);
    all.push({w,line});
  }));
  let cursor=0;
  return transcript=>{
    const tail=words(transcript.slice(-190)).slice(-10);
    let best=0,selected=-1;
    for(let back=0;back<Math.min(tail.length,3);back++) {
      const j=tail.length-1-back;
      for(const at of lookup.get(tail[j])||[]){
        if(at<cursor-16)continue;
        let matches=1,score=1-.3*back,idx=at-1;
        for(let i=j-1;i>=0 && idx>=0;i--){
          if(all[idx].w===tail[i]){score+=1.25;idx--;matches++;}
          else if(idx>0 && all[idx-1].w===tail[i]){score+=.8;idx-=2;matches++;}
          else score-=.15;
        }
        score-=Math.min(2,Math.abs(at-cursor)*.012);
        if(matches>=3 && score>best){selected=at;best=score;}
      }
    }
    if(selected<0)return '';
    cursor=selected;
    return lines[all[selected].line];
  };
}
