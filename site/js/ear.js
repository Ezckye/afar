// Runs next to the page, where browsers handle sound: passes on what the microphone hears, with the exact time at which each piece began.
/* global registerProcessor, AudioWorkletProcessor, currentTime */
const MANY = 512;
registerProcessor(
  'ear',
  class extends AudioWorkletProcessor {
    piece = new Float32Array(MANY);
    full = 0;
    at = 0;
    process([[sound]]) {
      if (!sound) return true; // nothing is connected yet
      if (!this.full) this.at = currentTime;
      this.piece.set(sound, this.full);
      this.full += sound.length;
      if (this.full >= MANY) {
        this.port.postMessage({ at: this.at, sound: this.piece }, [this.piece.buffer]);
        this.piece = new Float32Array(MANY);
        this.full = 0;
      }
      return true;
    }
  },
);
