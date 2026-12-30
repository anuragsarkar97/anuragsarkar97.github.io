// Limit full-context revisions to short phrases so a long verse cannot block new captions.
export function phraseStream(run,mode=0){
 let session=run.live(mode),count=0,stable='',lastDraft='';
 return (x,end=false)=>{
   count+=x.length;
   let energy=0;
   if(count>=96000)for(const v of x)energy+=v*v;
   const cut=count>=144000 || (count>=96000 && energy<.0008*x.length);
   const s=session(x,end||cut);
   const tail=(cut||end) ? (s||lastDraft) : s;
   const text=[stable,tail].filter(Boolean).join(' ');
   lastDraft=tail;
   if(cut&&!end){
     stable=text;count=0;session=run.live(mode);lastDraft='';
   }
   return text;
 };
}
