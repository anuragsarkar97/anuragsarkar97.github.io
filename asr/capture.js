// Retain both stereo channels. AudioWorklet output stays silent.
class Capture extends AudioWorkletProcessor {
  constructor({processorOptions}) {
    super();
    this.chunk=processorOptions.chunk;
    this.stereo=processorOptions.stereo;
    this.allocate();
  }
  allocate(){
    this.left=new Float32Array(this.chunk);
    this.right=this.stereo ? new Float32Array(this.chunk) : null;
    this.offset=0;
  }
  process(inputs) {
    const l=inputs[0]?.[0],r=inputs[0]?.[1]??l;
    if (!l) return true;
    for(let i=0;i<l.length;i++){
      this.left[this.offset]=l[i];
      if(this.right)this.right[this.offset]=r[i];
      if(++this.offset===this.chunk){
        const buffers=[this.left.buffer];
        if(this.right)buffers.push(this.right.buffer);
        this.port.postMessage({pcm:this.left,right:this.right},buffers);
        this.allocate();
      }
    }
    return true;
  }
}
registerProcessor('english64-input', Capture);
