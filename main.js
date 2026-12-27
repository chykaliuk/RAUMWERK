const room = document.querySelector("#room");
const form = document.querySelector("#project-form");
const mobileAction = document.querySelector(".mobile-action");
if (form) {
  form.addEventListener("submit", event => {
    event.preventDefault();
    location.assign(form.action);
  });
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      mobileAction.classList.toggle("is-obscured", entry.isIntersecting);
    }, {threshold: .15}).observe(form);
  }
}

// Store a full grid of noise samples once. The GPU interpolates between them.
function makeNoiseGrid(THREE, xSeed, ySeed, multiplier) {
  const size = 256;
  const pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const sample = Math.sin(x*xSeed + y*ySeed) * multiplier;
      pixels[(y*size+x)*4] = Math.round((sample-Math.floor(sample))*255);
    }
  }
  const texture = new THREE.DataTexture(pixels,size,size);
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

if (room) {
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  if (!motion.matches) {
    const library = document.createElement("script");
    library.src = "assets/three.bundle.js";
    library.onload = () => {
      for (const source of ["finish.js", "room.js", "studio.js"]) {
        const animation = document.createElement("script");
        animation.async = false;
        animation.src = source;
        document.head.append(animation);
      }
    };
    document.head.append(library);
  }
}
