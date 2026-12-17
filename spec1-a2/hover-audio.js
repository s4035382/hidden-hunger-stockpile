(() => {
  const audioBase = document.currentScript.src;
  const clips = {
    hover: { file: "assets/button-hover.wav", level: 1 },
    descent: { file: "assets/stage-descent.wav", level: 0.35 }
  };
  const controls = 'button, [role="button"], [data-hover-sound]';

  function createPlayer() {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    let context, loading;
    const samples = new Map();
    const active = new Map();

    return {
      unlock() {
        context ??= new AudioContext();
        const resumed = context.state === "running" ? undefined : context.resume().catch(() => {});
        loading ??= Promise.all(Object.entries(clips).map(async ([name, clip]) => {
          const response = await fetch(new URL(clip.file, audioBase));
          if (!response.ok) return;
          const bytes = await response.arrayBuffer();
          samples.set(name, await context.decodeAudioData(bytes));
        })).catch(() => {});
        return Promise.all([resumed, loading]);
      },
      play(name) {
        const sample = samples.get(name);
        if (!sample || context.state !== "running") return;
        active.get(name)?.stop();
        const source = context.createBufferSource();
        source.buffer = sample;
        const gain = context.createGain();
        gain.gain.value = clips[name].level;
        source.connect(gain);
        gain.connect(context.destination);
        active.set(name, source);
        source.onended = () => {
          source.disconnect();
          gain.disconnect();
          if (active.get(name) === source) active.delete(name);
        };
        source.start();
      }
    };
  }

  // Both artworks share one player when the mouth is embedded in the theatre.
  const parentPlayer = window.frameElement && window.parent.hiddenHungerAudio;
  const player = parentPlayer || createPlayer();
  if (!player) return;
  window.hiddenHungerAudio = player;

  document.addEventListener("pointerup", player.unlock, { passive: true });
  document.addEventListener("keydown", player.unlock);
  document.addEventListener("pointerover", event => {
    if (event.pointerType === "touch") return;
    const control = event.target.closest?.(controls);
    if (!control || control.matches(':disabled, [aria-disabled="true"]')) return;
    if (event.relatedTarget instanceof Node && control.contains(event.relatedTarget)) return;
    player.play("hover");
  });
})();
