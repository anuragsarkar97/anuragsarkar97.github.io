// The host AudioContext resamples the input to 16 kHz. Never send mic audio to the speakers.
class Capture extends AudioWorkletProcessor {
  constructor({processorOptions}) {
    super();
    this.buffer = new Float32Array(processorOptions.chunk);
    this.offset = 0;
  }
  process(inputs) {
    const input = inputs[0]?.[0];
    if (!input) return true;
    for (const x of input) {
      this.buffer[this.offset++] = x;
      if (this.offset === this.buffer.length) {
        const size = this.offset;
        this.port.postMessage(this.buffer, [this.buffer.buffer]);
        this.buffer = new Float32Array(size);
        this.offset = 0;
      }
    }
    return true;
  }
}
registerProcessor('english64-input', Capture);
