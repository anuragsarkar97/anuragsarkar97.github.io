// 16 kHz stereo stem separator. 64 ms FFT, 16 ms hop, four hops of context on each side.
const N=1024,H=256;
const cos=Float64Array.from({length:N},(_,i)=>Math.cos(2*Math.PI*i/N));
const sin=Float64Array.from({length:N},(_,i)=>Math.sin(2*Math.PI*i/N));
const windowFn=cos.map(x=>.5-.5*x);

function fft(x,y,sign){
  for(let i=1,j=0;i<N;i++){
    let bit=N>>1;
    for(;j&bit;bit>>=1) j^=bit;
    j^=bit;
    if(i<j){
      const a=x[i], b=y[i];
      x[i]=x[j];y[i]=y[j];x[j]=a;y[j]=b;
    }
  }
  for(let h=1;h<N;h*=2){
    for(let k=0;k<N;k+=2*h){
      for(let j=0;j<h;j++){
        const a=k+j,b=a+h,m=j*N/(2*h),c=cos[m],s=sign*sin[m];
        const u=x[b]*c-y[b]*s, v=x[b]*s+y[b]*c;
        x[b]=x[a]-u;y[b]=y[a]-v;x[a]+=u;y[a]+=v;
      }
    }
  }
}
function readLayer(data,offset,cols,rows) {
  const scale = new Float32Array(data,offset,rows);
  const bias = new Float32Array(data,offset+4*rows,rows);
  const code = new Int8Array(data,offset+8*rows,rows*cols);
  const weight = Float32Array.from(code,(q,i)=>q*scale[Math.floor(i/cols)]);
  return (x,out,skip=null,final=false)=>{
    let at=0;
    for(let r=0;r<rows;r++) {
      let a=bias[r],b=0,c=0,d=0;
      for(let j=0;j<cols;j+=4){
        a+=weight[at++]*x[j]; b+=weight[at++]*x[j+1];
        c+=weight[at++]*x[j+2]; d+=weight[at++]*x[j+3];
      }
      const v=a+b+c+d;
      out[r]=final ? 1/(1+Math.exp(-v)) : Math.max(0,v)+(skip ? .25*skip[r] : 0);
    }
  };
}
export function loadSeparator(bytes) {
  if(bytes.byteLength!==1025024)throw Error('Vocal separator size mismatch');
  const data=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
  let p=0;
  const [first,context,middle,output]=[[384,384],[1920,384],[384,256],[256,128]].map(([cols,rows])=>{
    const layer=readLayer(data,p,cols,rows); p+=(cols+8)*rows; return layer;
  });
  return function stream(){
    let left=new Float32Array(N/2),right=new Float32Array(N/2);
    let consumed=0,emitted=0,skip=N/2,closed=false;
    const zero=new Float32Array(384);
    const frames=Array(4).fill({hidden:zero});
    const features=new Float32Array(384),ctx=new Float32Array(1920),h=new Float32Array(384);
    const z=new Float32Array(256),mask=new Float32Array(128),ola=new Float64Array(N);
    function frame(start,out){
      const re=new Float64Array(N),im=new Float64Array(N);
      const sr=new Float64Array(N),si=new Float64Array(N);
      for(let i=0;i<N;i++) {
        const l=left[start+i],r=right[start+i],w=.5*windowFn[i];
        re[i]=(l+r)*w; sr[i]=(l-r)*w;
      }
      fft(re,im,-1); fft(sr,si,-1);
      let avg=0;
      for(let b=0;b<128;b++) {
        let m=0,s=0;
        for(let k=b*4;k<(b+1)*4;k++) {
          const a=re[k]**2+im[k]**2,side=sr[k]**2+si[k]**2;
          m+=a;s+=side;
          const gain=Math.max(.08,a/(a+4*side+1e-10))*Math.min(1,(k*16000/N/155)**3);
          re[k]*=gain;im[k]*=gain;
        }
        const u=Math.log(m*.25+1e-8),v=Math.log(s*.25+1e-8);
        features[b]=(u+3)/5;features[128+b]=u;features[256+b]=(v-u)/4;avg+=u/128;
      }
      for(let b=128;b<256;b++)features[b]=(features[b]-avg)/3;
      for(let i=0;i<384;i++)features[i]=Math.max(-3,Math.min(3,features[i]));
      const hidden=new Float32Array(384);first(features,hidden);
      const a=re[512]**2+im[512]**2;
      re[512]*=Math.max(.08,a/(a+4*(sr[512]**2+si[512]**2)+1e-10));
      frames.push({re,im,hidden});
      if(frames.length<9)return;
      let pos=0;
      for(const k of [0,3,4,5,8]){ctx.set(frames[k].hidden,pos);pos+=384;}
      const mid=frames[4];context(ctx,h,mid.hidden);middle(h,z);output(z,mask,null,true);
      for(let k=0;k<=512;k++){
        const g=.46+.74*mask[Math.min(127,k>>2)];
        mid.re[k]*=g;mid.im[k]*=g;
        if(k>0 && k<512){mid.re[N-k]=mid.re[k];mid.im[N-k]=-mid.im[k];}
      }
      fft(mid.re,mid.im,1);
      for(let k=0;k<N;k++)ola[k]+=mid.re[k]*windowFn[k]/(N*1.5);
      if(skip>0)skip-=H;
      else for(let k=0;k<H && emitted<consumed;k++,emitted++)out.push(ola[k]);
      ola.copyWithin(0,H);ola.fill(0,N-H);frames.shift();
    }
    return (l,r=l,last=false)=>{
      if(closed || l.length!==r.length)throw Error('Invalid stereo stream');
      consumed+=l.length;
      function add(a,b){
        const y=new Float32Array(a.length+b.length+(last?N*2:0));y.set(a);y.set(b,a.length);return y;
      }
      left=add(left,l);right=add(right,r);
      const out=[];let i=0;
      for(;i+N<=left.length && (!last || emitted<consumed);i+=H)frame(i,out);
      left=left.slice(i);right=right.slice(i);
      if(last && emitted!==consumed)throw Error('Incomplete audio flush');
      closed=last;
      return Float32Array.from(out);
    };
  };
}
