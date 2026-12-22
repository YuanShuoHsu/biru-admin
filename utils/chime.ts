// https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Best_practices#autoplay_policy

const CHIME_SECONDS = 0.4;

let audioContext: AudioContext | null = null;

const listeners = new Set<() => void>();

export const subscribeChime = (listener: () => void) => {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
};

export const isChimeRunning = () => audioContext?.state === "running";

export const startChime = () => {
  if (!audioContext) {
    audioContext = new AudioContext();
    audioContext.addEventListener("statechange", () =>
      listeners.forEach((listener) => listener()),
    );
  }

  return audioContext.resume();
};

export const playChime = () => {
  if (!audioContext) return;

  const oscillator = new OscillatorNode(audioContext, { frequency: 880 });
  const gain = new GainNode(audioContext);
  const { currentTime } = audioContext;

  if (audioContext.state === "suspended") void audioContext.resume();
  const endTime = currentTime + CHIME_SECONDS;

  gain.gain.setValueAtTime(0.3, currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, endTime);
  oscillator.connect(gain).connect(audioContext.destination);
  oscillator.start();
  oscillator.stop(endTime);
};
