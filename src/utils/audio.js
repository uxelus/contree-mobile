export function unlockAudio(state) {
  if (state.audioReady) {
    return state.audioContext;
  }
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) {
    return null;
  }
  state.audioContext = new AudioCtx();
  state.audioReady = true;
  return state.audioContext;
}

export function playSound(state, name) {
  if (!state.soundEnabled) {
    return;
  }
  const context = unlockAudio(state);
  if (!context) {
    return;
  }
  if (context.state === "suspended") {
    context.resume();
  }

  const now = context.currentTime;
  const presets = {
    button: [[660, 0.018, "triangle", 0.03]],
    pass: [[220, 0.04, "sine", 0.02]],
    bid: [[440, 0.05, "triangle", 0.03], [660, 0.04, "triangle", 0.022]],
    counter: [[220, 0.05, "square", 0.03], [330, 0.08, "sawtooth", 0.025]],
    deal: [[360, 0.025, "triangle", 0.018], [480, 0.025, "triangle", 0.015], [580, 0.025, "triangle", 0.015]],
    card: [[520, 0.03, "triangle", 0.025]],
    trick: [[280, 0.04, "sine", 0.03], [420, 0.06, "triangle", 0.026]],
    roundEnd: [[520, 0.07, "triangle", 0.03], [660, 0.1, "triangle", 0.025]],
    victory: [[440, 0.08, "triangle", 0.03], [550, 0.08, "triangle", 0.03], [740, 0.16, "triangle", 0.04]],
  };

  (presets[name] || []).forEach(([frequency, duration, type, gain], index) => {
    const oscillator = context.createOscillator();
    const volume = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, now + index * 0.045);
    volume.gain.setValueAtTime(0.0001, now + index * 0.045);
    volume.gain.exponentialRampToValueAtTime(gain, now + index * 0.045 + 0.01);
    volume.gain.exponentialRampToValueAtTime(0.0001, now + index * 0.045 + duration);
    oscillator.connect(volume);
    volume.connect(context.destination);
    oscillator.start(now + index * 0.045);
    oscillator.stop(now + index * 0.045 + duration + 0.02);
  });
}
