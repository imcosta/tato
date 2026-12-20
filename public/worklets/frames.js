// Gathers the microphone audio in frames of about 21 ms and sends each frame
// to the main thread with its energy (RMS). Runs on the audio thread.
const SIZE = 1024;

class Frames extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buffer = new Float32Array(SIZE);
    this.filled = 0;
  }

  process(inputs) {
    const channel = inputs[0] && inputs[0][0];
    if (!channel) return true;
    let i = 0;
    while (i < channel.length) {
      const n = Math.min(channel.length - i, SIZE - this.filled);
      this.buffer.set(channel.subarray(i, i + n), this.filled);
      this.filled += n;
      i += n;
      if (this.filled === SIZE) {
        let sum = 0;
        for (let k = 0; k < SIZE; k++) sum += this.buffer[k] * this.buffer[k];
        const samples = this.buffer.slice();
        this.port.postMessage({ rms: Math.sqrt(sum / SIZE), samples }, [samples.buffer]);
        this.filled = 0;
      }
    }
    return true;
  }
}

registerProcessor('frames', Frames);
