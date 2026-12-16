let audio: AudioContext | undefined;
export function unlock() {
  if (!window.AudioContext) return;
  audio ??= new AudioContext();
  void audio.resume();
}
export function sound(
  start: number,
  end: number,
  seconds: number,
  volume = 0.065,
  type: OscillatorType = "sine",
) {
  if (!audio || audio.state !== "running") return;
  const osc = audio.createOscillator(),
    gain = audio.createGain(),
    t = audio.currentTime;
  osc.type = type;
  osc.frequency.setValueAtTime(start, t);
  osc.frequency.exponentialRampToValueAtTime(end, t + seconds);
  gain.gain.setValueAtTime(0.001, t);
  gain.gain.linearRampToValueAtTime(volume, t + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
  osc.connect(gain).connect(audio.destination);
  osc.start(t);
  osc.stop(t + seconds + 0.01);
}
