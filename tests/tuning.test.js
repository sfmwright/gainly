import { createRequire } from 'node:module';
import { expect, it } from 'vitest';

const { hz, detectPitch } = createRequire(import.meta.url)('../assets/tuning.js');

it.each([[40, 82.4069], [45, 110], [64, 329.6276], [69, 440], [81, 880]])(
  'maps MIDI note %i to %f Hz', (midi, frequency) => {
    expect(hz(midi)).toBeCloseTo(frequency, 3);
  }
);

it.each([44100, 48000])('detects open strings at a sample rate of %i Hz', rate => {
  const scratch = new Float32Array(Math.ceil(rate / 55) + 2);
  for (const frequency of [73.416, 82.407, 110, 146.832, 196, 246.942, 329.628]) {
    const samples = Float32Array.from({length: 4096}, (_, i) => {
      const phase = 2 * Math.PI * frequency * i / rate;
      return 0.6 * Math.sin(phase) + 0.2 * Math.sin(2 * phase);
    });
    const detected = detectPitch(samples, rate, scratch);
    expect(detected).not.toBeNull();
    const cents = 1200 * Math.log2(detected / frequency);
    expect(Math.abs(cents), frequency + ' Hz').toBeLessThan(1);
  }
  expect(detectPitch(new Float32Array(4096), rate, scratch)).toBeNull();
});
