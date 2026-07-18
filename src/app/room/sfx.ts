import type { EmoteType, PetSpecies } from "../../shared/schema";

let ctx: AudioContext | null = null;

const PET_PITCH: Record<PetSpecies, number> = {
  cat: 660,
  dog: 440,
  fox: 740,
  rabbit: 880,
  panda: 330,
  frog: 260,
  owl: 520,
  penguin: 390,
};

const EMOTE_PITCH: Record<EmoteType, number[]> = {
  wave: [520, 660],
  heart: [440, 660, 880],
  spark: [880, 1180, 1560],
  zzz: [330, 294],
};

function getAudioContext(): AudioContext | null {
  if (!("AudioContext" in window) && !("webkitAudioContext" in window)) return null;
  const AudioContextCtor =
    window.AudioContext ??
    (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextCtor) return null;
  ctx ??= new AudioContextCtor();
  return ctx;
}

function playTone(frequency: number, start: number, duration: number, volume: number) {
  const audio = getAudioContext();
  if (!audio) return;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = "square";
  osc.frequency.setValueAtTime(frequency, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain);
  gain.connect(audio.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

/** Play a short 8-bit chirp when a user explicitly selects a pet. */
export function playPetSelectSound(species: PetSpecies) {
  const audio = getAudioContext();
  if (!audio) return;
  const start = audio.currentTime;
  playTone(PET_PITCH[species], start, 0.055, 0.035);
  playTone(PET_PITCH[species] * 1.5, start + 0.055, 0.07, 0.025);
}

/** Play a quiet multi-note emote cue from an explicit emote button click. */
export function playEmoteSound(emote: EmoteType) {
  const audio = getAudioContext();
  if (!audio) return;
  const start = audio.currentTime;
  EMOTE_PITCH[emote].forEach((pitch, i) => {
    playTone(pitch, start + i * 0.055, 0.065, 0.025);
  });
}
