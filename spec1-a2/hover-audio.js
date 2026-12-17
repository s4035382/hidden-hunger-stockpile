(() => {
  const audioUrl = new URL("assets/button-hover.wav", document.currentScript.src);
  const controls = 'button, [role="button"], [data-hover-sound]';

  function createPlayer() {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    let context, sample, loading, active;

    return {
      unlock() {
        context ??= new AudioContext();
        if (context.state !== "running") context.resume().catch(() => {});
        loading ??= fetch(audioUrl)
          .then(response => {
            if (!response.ok) throw new Error("Hover sound could not load");
            return response.arrayBuffer();
          })
          .then(bytes => context.decodeAudioData(bytes))
          .then(decoded => { sample = decoded; })
          .catch(() => {});
      },
      play() {
        if (!sample || context.state !== "running") return;
        active?.stop();
        const source = context.createBufferSource();
        source.buffer = sample;
        source.connect(context.destination);
        active = source;
        source.onended = () => {
          source.disconnect();
          if (active === source) active = null;
        };
        source.start();
      }
    };
  }

  // Both artworks share one player when the mouth is embedded in the theatre.
  const parentPlayer = window.frameElement && window.parent.hiddenHungerHoverPlayer;
  const player = parentPlayer || createPlayer();
  if (!player) return;
  window.hiddenHungerHoverPlayer = player;

  document.addEventListener("pointerup", player.unlock, { passive: true });
  document.addEventListener("keydown", player.unlock);
  document.addEventListener("pointerover", event => {
    if (event.pointerType === "touch") return;
    const control = event.target.closest?.(controls);
    if (!control || control.matches(':disabled, [aria-disabled="true"]')) return;
    if (event.relatedTarget instanceof Node && control.contains(event.relatedTarget)) return;
    player.play();
  });
})();
