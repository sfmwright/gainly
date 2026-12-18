import { beforeEach, it, expect, vi } from 'vitest';
import { usePracticePage } from './practice-page.js';

const page = usePracticePage('tuning');
const { $, set } = page;
let track, source, audio, oscillator, frequency;
const tick = () => vi.advanceTimersByTimeAsync(100);
async function start() {
  $('#tunerStart').click();
  await tick();
}

beforeEach(() => {
  $('#tuning').classList.add('on');
  frequency = 110;
  track = new page.window.EventTarget();
  track.stop = vi.fn();
  source = {connect:vi.fn(), disconnect:vi.fn()};
  oscillator = {frequency:{}, connect:vi.fn(), disconnect:vi.fn(), start:vi.fn(), stop:vi.fn()};
  audio = {
    currentTime: 0, sampleRate: 44100, state:'suspended', resume:vi.fn(),
    createMediaStreamSource: () => source,
    createAnalyser: () => ({
      getFloatTimeDomainData(samples) {
        for (let i=0; i<samples.length; i++) samples[i] = Math.sin(2*Math.PI*frequency*i/audio.sampleRate);
      }
    }),
    createOscillator: () => oscillator,
    createGain: () => ({
      connect:vi.fn(), disconnect:vi.fn(),
      gain:{setValueAtTime:vi.fn(), exponentialRampToValueAtTime:vi.fn()}
    })
  };
  page.window.AudioContext = function() { return audio; };
  page.window.navigator.mediaDevices = {getUserMedia:vi.fn().mockResolvedValue({getTracks:()=>[track]})};
});

it.each([[108,'Flat'], [110,'In tune'], [112,'Sharp']])('reads %i Hz against the fifth string', async (hz, label) => {
  frequency = hz;
  await start();
  expect($('#tunerTargetNote').textContent).toBe('A2 · String 5');
  expect($('#tunerFeedback').textContent).toMatch(new RegExp('^'+label));
  frequency = 0;
  await tick();
  expect($('#tunerFeedback').textContent).toBe('Pluck one string.');
});

it('distinguishes automatic and locked targets for doubled open D strings', async () => {
  set('#guitarTuning','openD5');
  frequency = 293.66;
  await start();
  expect($('#tunerTargetNote').textContent).toBe('D4 · Strings 2 / 1');
  set('#tunerTarget','5');
  await tick();
  expect($('#tunerTargetNote').textContent).toBe('D4 · String 1');
});

it('suppresses detection during the Drop D reference tone', async () => {
  set('#guitarTuning','dropD');
  await start();
  $('[data-tuning-string="0"]').click();
  await tick();
  expect(oscillator.frequency.value).toBeCloseTo(73.416,2);
  expect($('#tunerFeedback').textContent).toContain('reference');
  oscillator.onended();
  expect(oscillator.disconnect).toHaveBeenCalledOnce();
  audio.currentTime = 2;
  await tick();
  expect($('#tunerFeedback').textContent).toContain('In tune');
});

it.each(['stop','ended','pagehide'])('releases the microphone on %s', async reason => {
  await start();
  if (reason === 'stop') $('#tunerStop').click();
  else (reason === 'ended' ? track : page.window).dispatchEvent(new page.window.Event(reason));
  await tick();
  expect(track.stop).toHaveBeenCalledOnce();
  expect(source.disconnect).toHaveBeenCalledOnce();
  expect($('#tunerStart').disabled).toBe(false);
  expect($('#tunerPitch').textContent).toBe('—');
});

it('releases a stream granted after cancellation', async () => {
  let grant;
  page.window.navigator.mediaDevices.getUserMedia.mockReturnValue(new Promise(resolve => { grant = resolve; }));
  await start();
  $('#tunerStop').click();
  grant({getTracks:()=>[track]});
  await tick();
  expect(track.stop).toHaveBeenCalledOnce();
  expect(source.connect).not.toHaveBeenCalled();
});

it.each([['NotAllowedError','denied'],['NotFoundError','No microphone'],['AbortError','Could not start']])(
  'reports %s and permits retry', async (name, message) => {
    page.window.navigator.mediaDevices.getUserMedia.mockRejectedValueOnce({name});
    await start();
    expect($('#tunerStatus').textContent).toContain(message);
    await start();
    expect($('#tunerStatus').textContent).toBe('Listening');
  });

it('explains unavailable microphone and reference audio', async () => {
  delete page.window.navigator.mediaDevices;
  delete page.window.AudioContext;
  await start();
  expect($('#tunerStatus').textContent).toContain('HTTPS');
  $('[data-tuning-string]').click();
  await tick();
  expect($('#tuningReferenceStatus').textContent).toContain('Could not play');
});
