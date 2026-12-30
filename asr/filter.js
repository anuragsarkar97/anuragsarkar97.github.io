// Mono 16 kHz, 32 ms analysis window and 10 ms stride. No host DSP libraries.
const N=512, H=160, B=48;
const edges=[0,2,4,6,8,10,12,14,16,18,20,22,24,26,28,30,32,36,40,44,48,52,56,60,64,68,72,76,80,84,88,92,96,106,116,126,136,146,156,166,176,186,196,206,216,226,236,246,257];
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
function layer(w,p,x,out,final=false){
  const bias=p+x.length*out.length;
  for(let k=0;k<out.length;k++){
    let v=w[bias+k];
    for(let j=0;j<x.length;j++)v+=x[j]*w[p++];
    out[k]=final ? 1/(1+Math.exp(-v)) : Math.max(0,v);
  }
  return bias+out.length;
}
function block(input,w){
  const T=1+Math.floor(input.length/H);
  const real=new Float64Array(N),imag=new Float64Array(N);
  const z=new Float32Array(T*B);
  function analyze(t){
    const start=t*H-N/2;
    for(let j=0;j<N;j++)real[j]=(input[start+j]??0)*windowFn[j];
    imag.fill(0);
    fft(real,imag,-1);
  }
  let peak=1e-16;
  for(let t=0;t<T;t++){
    analyze(t);
    for(let b=0;b<B;b++){
      let e=0;
      for(let j=edges[b];j<edges[b+1];j++) e+=real[j]**2+imag[j]**2;
      z[t*B+b]=e;
      peak=Math.max(peak,e);
    }
  }
  const sums=new Float64Array((T+1)*B);
  const floor=new Float32Array(B), temp=new Float32Array(T);
  for(let b=0;b<B;b++){
    for(let t=0;t<T;t++){
      const k=t*B+b;
      temp[t]=z[k]=Math.log(Math.max(z[k]/peak,1e-9));
      sums[k+B]=sums[k]+z[k];
    }
    floor[b]=temp.sort()[Math.floor(T/5)];
  }
  const out=new Float32Array(input.length),den=new Float32Array(input.length);
  const x=new Float32Array(4*B),h=new Float32Array(128),g=new Float32Array(128),m=new Float32Array(B);
  for(let t=0;t<T;t++){
    const mean=(b,r)=>{
      const l=Math.max(0,t-r),u=Math.min(T,t+r+1);
      return (sums[u*B+b]-sums[l*B+b])/(u-l);
    };
    for(let b=0;b<B;b++){
      const l=z[t*B+b], base=floor[b]+2;
      x[b]=(l+8)*.2;x[B+b]=(l-base)*.22;
      x[2*B+b]=(mean(b,2)-base)*.22;x[3*B+b]=(mean(b,10)-base)*.22;
    }
    const p=layer(w,0,x,h);
    const q=layer(w,p,h,g);
    layer(w,q,g,m,true);
    analyze(t);
    for(let b=0;b<B;b++){
      // Retain some unfiltered audio to preserve faint consonants.
      const gain=.18+.82*Math.max(.055,m[b]**1.35);
      for(let j=edges[b];j<edges[b+1];j++){
        real[j]*=gain;imag[j]*=gain;
        if(j>0 && j<N/2){real[N-j]=real[j];imag[N-j]=-imag[j];}
      }
    }
    fft(real,imag,1);
    for(let j=0;j<N;j++){
      const i=t*H+j-N/2;
      if(i<0||i>=input.length)continue;
      out[i]+=real[j]*windowFn[j]/N;
      den[i]+=windowFn[j]**2;
    }
  }
  for(let i=0;i<out.length;i++)out[i]/=den[i];
  return out;
}
export function enhance(input,w){
  if(w.length!==47408)throw Error('Invalid filter weights.');
  const length=16000*12, fade=3200;
  if(input.length<=length)return block(input,w);
  const out=new Float32Array(input.length);
  for(let i=0;i<input.length;i+=length-fade){
    const x=block(input.subarray(i,i+length),w);
    if(i)for(let j=0;j<fade;j++)x[j]=out[i+j]+(x[j]-out[i+j])*j/fade;
    out.set(x,i);
    if(i+x.length===input.length)break;
  }
  return out;
}
