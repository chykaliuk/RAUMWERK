(() => {
  const canvas = document.querySelector("#room");
  const frame = canvas.parentElement;
  const copy = frame.querySelector(".hero-copy");
  const palette = frame.querySelector(".palette");
  const tones = [...palette.querySelectorAll("button")];
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const T = window.THREE;
  let renderer;
  try {
    renderer = new T.WebGLRenderer({canvas, antialias: true, alpha: false, preserveDrawingBuffer:true});
  } catch {
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.45));
  renderer.outputColorSpace = T.SRGBColorSpace;
  const scene = new T.Scene();
  scene.background = new T.Color("#ded8c4");
  const camera = new T.PerspectiveCamera(39, 1, .1, 65);
  const daylight = new T.DirectionalLight("#fff1d8", 2.3);
  daylight.position.set(6, 8, 8);
  scene.add(daylight, new T.HemisphereLight("#f4f4e3", "#a48d70", 1.25));

  const roomObjects = new T.Group();
  scene.add(roomObjects);
  const wallUniforms = {
    samples: {value:makeNoiseGrid(T,127.1,311.7,43758.5453)},
    pigment: {value: new T.Color(.128,.206,.153)},
    baseCoat: {value: new T.Color()},
    repaint: {value: 0},
    bounds: {value: new T.Vector4()},
    progress: {value: 0},
    narrow: {value: 0}
  };
  const wallMaterial = new T.ShaderMaterial({
    uniforms: wallUniforms,
    vertexShader: `
      varying vec2 coord;
      void main() {
        coord = vec2(uv.x, 1.0 - uv.y);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 coord;
      uniform vec4 bounds;
      uniform vec3 pigment;
      uniform vec3 baseCoat;
      uniform float repaint;
      uniform float progress;
      uniform float narrow;
      uniform sampler2D samples;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        vec2 u = f*f*(3.0-2.0*f);
        return texture2D(samples,(i+u+.5)/256.).r;
      }
      void main() {
        vec2 pos = (coord - bounds.xy) / bounds.zw;
        float uneven = (noise(coord * vec2(220.0,170.0)) - 0.5) * 0.009;
        float columns = mix(5.0, 4.0, narrow);
        float column = floor(clamp(pos.x, 0.0, .99999) * columns);
        float stroke = clamp(progress - column, 0.0, 1.0);
        float line = mix(pos.y, 1.0-pos.y, mod(column,2.0));
        float paintArea = step(-uneven,pos.x)*step(pos.x,1.0+uneven)
          *step(-uneven,pos.y)*step(pos.y,1.0+uneven);
        float painted = paintArea*step(.001,stroke)
          *max(step(1.0,stroke), smoothstep(line-.012,line+.009,stroke+uneven));
        float texture = (noise(coord*24.0)-.5)*.041 + (noise(coord*144.0)-.5)*.025 + (hash(gl_FragCoord.xy)-.5)*.028;
        float beamX = coord.x + (coord.y - .36) * .33;
        float beam = smoothstep(.57,.60,beamX)*(1.0-smoothstep(.86,.89,beamX))
          *smoothstep(.10,.16,coord.y)*(1.0-smoothstep(.75,.91,coord.y));
        float mullion = smoothstep(.010,.024,abs(beamX-.72)) * smoothstep(.007,.017,abs(coord.y-.46+coord.x*.12));
        float sun = beam * mullion * mix(.10,.034,narrow);
        float ambient = coord.x*.13 - coord.y*.055;
        vec3 plaster = vec3(.73,.70,.61)+ambient+texture+sun;
        float shading = ambient*.31+texture*.72+sun*.51;
        vec3 base = mix(plaster,baseCoat+shading,paintArea*repaint);
        gl_FragColor = vec4(mix(base,pigment+shading,painted), 1.0);
      }
    `
  });

  const material = (color, roughness = .8, metalness = 0) => new T.MeshStandardMaterial({color, roughness, metalness});
  const wood = material("#9b7049");
  const plaster = material("#b9af96");
  const trim = material("#d6cbb0");
  const frameMaterial = material("#6f7460");
  const sky = new T.MeshBasicMaterial({color:"#f4f4df"});
  const oakEdge = material("#896240");
  const ceramic = material("#d0b998");
  const ceramicDark = material("#745841");
  const branch = material("#4e5130");
  const leaves = [material("#667247"),material("#78865b"),material("#515e38")];
  const steel = material("#b2b8ab", .28, .58);
  const handle = material("#333832", .48);
  const nap = material("#345a3e", .95);
  const cap = material("#e7e0c3");

  function surfaceTexture(base, grain, woodGrain = false) {
    const textureCanvas = document.createElement("canvas");
    textureCanvas.width = textureCanvas.height = 256;
    const context = textureCanvas.getContext("2d");
    context.fillStyle = base;
    context.fillRect(0, 0, 256, 256);
    let seed = 13471;
    const random = () => {
      seed = (1664525 * seed + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    context.fillStyle = grain;
    for (let index = 0; index < 6200; index++) {
      context.globalAlpha = random() * .24;
      context.fillRect(random()*256, random()*256, woodGrain ? 7 + random()*70 : 1+random()*3, random()*1.5);
    }
    const texture = new T.CanvasTexture(textureCanvas);
    texture.colorSpace = T.SRGBColorSpace;
    texture.wrapS = texture.wrapT = T.RepeatWrapping;
    return texture;
  }
  wood.map = surfaceTexture("#edcc9d","#7c5035",true);
  const floor = material("#ad9f88");
  floor.map = surfaceTexture("#f7eedc","#aa9374");
  floor.map.repeat.set(3, 3);
  nap.map = surfaceTexture("#d1dbc4", "#496e51");
  const shadowCanvas = document.createElement("canvas");
  shadowCanvas.width = shadowCanvas.height = 128;
  const shadowContext = shadowCanvas.getContext("2d");
  const gradient = shadowContext.createRadialGradient(64,64,5,64,64,63);
  gradient.addColorStop(0,"#2c251cd9");
  gradient.addColorStop(.58,"#2c251c65");
  gradient.addColorStop(1,"#2c251c00");
  shadowContext.fillStyle = gradient;
  shadowContext.fillRect(0,0,128,128);
  const shadow = new T.MeshBasicMaterial({map:new T.CanvasTexture(shadowCanvas), transparent:true, depthWrite:false});

  function mesh(geometry, appearance, x, y, z, parent = roomObjects) {
    const object = new T.Mesh(geometry, appearance);
    object.position.set(x,y,z);
    parent.add(object);
    return object;
  }
  function box(width,height,depth,appearance,x,y,z,parent) {
    return mesh(new T.BoxGeometry(width,height,depth),appearance,x,y,z,parent);
  }
  function rod(start,end,radius,appearance,parent = roomObjects) {
    const a = new T.Vector3(...start);
    const b = new T.Vector3(...end);
    const axis = b.clone().sub(a);
    const center = a.clone().addScaledVector(axis,.5);
    const cylinder = mesh(new T.CylinderGeometry(radius,radius,axis.length(),9),appearance,...center.toArray(),parent);
    cylinder.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize());
    return cylinder;
  }
  function ellipse(width, depth, x, y, z) {
    const object = mesh(new T.PlaneGeometry(width,depth),shadow,x,y,z);
    object.rotation.x = -Math.PI/2;
  }
  function vase(x,y,z,scale) {
    const profile = [[0,0],[.17,0],[.23,.08],[.25,.25],[.21,.39],[.11,.48],[.095,.59],[.102,.60],[.096,.63],[.073,.63],[.072,.48],[.15,.36],[.18,.15],[0,.12]];
    const object = mesh(new T.LatheGeometry(profile.map(([r,h]) => new T.Vector2(r,h)),28),ceramic,x,y,z);
    object.scale.setScalar(scale);
    const rim = mesh(new T.CylinderGeometry(.076,.076,.013,22),ceramicDark,x,y+.51*scale,z);
    rim.scale.setScalar(scale);
    for (let index = 0; index < 5; index++) {
      const direction = index-2;
      const end = [x+direction*.16*scale,y+(.97+Math.sin(index*1.6)*.23)*scale,z+Math.sin(index*2)*.12*scale];
      rod([x,y+.55*scale,z],end,.009*scale,branch);
      for (let position = 1; position < 4; position++) {
        const ratio = .45+position*.135;
        const side = position%2 === 0 ? -1 : 1;
        const leaf = mesh(new T.SphereGeometry(1,8,5),leaves[(index+position)%3],
          x+(end[0]-x)*ratio+side*.05*scale,
          y+.55*scale+(end[1]-y-.55*scale)*ratio,
          z+(end[2]-z)*ratio);
        leaf.scale.set(.095*scale,.027*scale,.046*scale);
        leaf.rotation.z = side*.64;
      }
    }
  }

  let roller, barrel, barrelRadius, columns, paint, width;
  const height = 8;
  const distance = height / (2 * Math.tan(T.MathUtils.degToRad(camera.fov / 2)));
  const projectX = value => (value-.5)*width;
  const projectY = value => (.5-value)*height;
  function layout() {
    previousRoller = null;
    const freed = new Set();
    roomObjects.traverse(object => {
      if (object.geometry && !freed.has(object.geometry)) {
        object.geometry.dispose();
        freed.add(object.geometry);
      }
    });
    roomObjects.clear();
    const aspect = frame.clientWidth / frame.clientHeight;
    const narrow = matchMedia("(max-width:650px)").matches;
    const backEdge = narrow ? 1.09 : .87;
    width = height*aspect;
    columns = narrow ? 4 : 5;
    paint = {left: narrow ? .02 : .022, right: narrow ? .982 : .68, top: narrow ? .042 : .055, bottom: narrow ? .79 : .88};
    const wallWidth = width*(backEdge+.15);
    const wallBottom = .91;
    const wallLeft = -.15;
    const wallTop = -.19;
    const wallSpan = wallBottom-wallTop;
    const floorY = projectY(wallBottom);
    const edgeX = projectX(backEdge);
    wallUniforms.bounds.value.set((paint.left-wallLeft)/(backEdge-wallLeft),(paint.top-wallTop)/wallSpan,
      (paint.right-paint.left)/(backEdge-wallLeft),(paint.bottom-paint.top)/wallSpan);
    wallUniforms.narrow.value = narrow ? 1 : 0;
    mesh(new T.PlaneGeometry(wallWidth,height*wallSpan),wallMaterial,projectX((wallLeft+backEdge)/2),projectY(wallTop+wallSpan/2),0);
    const flooring = mesh(new T.PlaneGeometry(width*2.7,18),floor,0,floorY,8);
    flooring.rotation.x = -Math.PI/2;
    box(wallWidth,.105,.06,trim,projectX((wallLeft+backEdge)/2),floorY+.052,.035);
    if (!narrow) {
      box(.09,10,9,plaster,edgeX+.05,.5,4.5);
      box(.1,5.1,3.8,sky,edgeX-.015,.46,2.55);
      for (const z of [.63,2.52,4.45]) box(.14,5.22,.065,frameMaterial,edgeX-.09,.46,z);
      for (const y of [-2.12,.34,3.04]) box(.14,.07,3.86,frameMaterial,edgeX-.09,y,2.55);
      box(.31,.1,4.01,trim,edgeX-.12,-2.16,2.53);
    }

    const benchX = projectX(narrow ? .70 : .746);
    const benchZ = narrow ? 2.1 : 1.65;
    const benchWidth = narrow ? width*.69 : width*.222;
    const seat = floorY+.78;
    ellipse(benchWidth*1.35,1.5,benchX,floorY+.006,benchZ+.02);
    box(benchWidth,.14,.82,wood,benchX,seat,benchZ);
    box(benchWidth*.86,.068,.62,oakEdge,benchX,seat-.095,benchZ);
    for (const direction of [-1,1]) {
      for (const z of [benchZ-.24,benchZ+.24]) {
        box(.095,.68,.095,wood,benchX+direction*benchWidth*.37,floorY+.34,z);
      }
    }
    vase(benchX+benchWidth*.22,seat+.072,benchZ-.07,narrow?.73:1);

    roller = new T.Group();
    roomObjects.add(roller);
    const length = width*(paint.right-paint.left)/columns;
    barrelRadius = narrow ? .115 : .14;
    barrel = new T.Group();
    roller.add(barrel);
    rod([-length/2,0,0],[length/2,0,0],barrelRadius,nap,barrel);
    for (const end of [-1,1]) {
      rod([end*length/2,0,0],[end*(length/2+.033),0,0],barrelRadius*.87,cap,barrel);
    }
    const end = length/2+.038;
    const arm = [[end,0,0],[end+.12,0,0],[end+.14,-.16,.11],[.26,-.37,.37],[.23,-.52,.43]];
    arm.slice(1).forEach((point,index) => rod(arm[index],point,.027,steel,roller));
    rod(arm.at(-1),[.16,-.95,.57],.075,handle,roller);
    rod([.16,-.95,.57],[.152,-1.0,.585],.064,cap,roller);

    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    renderer.setSize(frame.clientWidth,frame.clientHeight,false);
  }

  const duration = 3850;
  let paintReady = false;
  let start, visible = true, pending = 0, active = !motion.matches;
  let warmingUp = true;
  let copyBounds, previousRoller;
  function measureCopy() {
    const area = frame.getBoundingClientRect();
    const text = copy.getBoundingClientRect();
    copyBounds = {width:area.width,height:area.height,left:text.left-area.left,
      top:text.top-area.top,right:text.width+6,bottom:text.height+6};
  }
  const ease = value => value*value*(3-2*value);
  function render(now) {
    pending = 0;
    if (renderer.getContext().isContextLost()) return;
    if (start === undefined) start = now;
    const elapsed = active ? now-start : duration;
    const frameTop = frame.getBoundingClientRect().top;
    const t = Math.max(0,Math.min(1,elapsed/duration));
    const stride = T.MathUtils.clamp((t-.12)/.73,0,1)*columns;
    const currentColumn = Math.min(columns-1,Math.floor(stride));
    const fraction = Math.min(1,stride-currentColumn);
    const turn = .19;
    const stroke = ease(T.MathUtils.clamp((fraction-turn)/(1-turn),0,1));
    const movingDown = currentColumn%2 === 0;
    const shift = currentColumn ? ease(T.MathUtils.clamp(fraction/turn,0,1)) : 1;
    const rollerX = T.MathUtils.lerp(paint.left,paint.right,(currentColumn-.5+shift)/columns);
    const rollerY = T.MathUtils.lerp(paint.top,paint.bottom,movingDown ? stroke : 1-stroke);
    wallUniforms.progress.value = currentColumn+stroke;
    const entrance = ease(T.MathUtils.clamp(t/.12,0,1));
    const exit = ease(T.MathUtils.clamp((t-.85)/.115,0,1));
    roller.visible = t < .965;
    roller.position.set(projectX(rollerX) - (1-entrance)*width*.28 + exit*width*.4,
      projectY(rollerY)+(1-entrance)*1.3-exit*2.15, barrelRadius+.021+exit*.65);
    roller.rotation.z = (1-entrance)*.24-exit*.29;
    barrel.rotation.x = -roller.position.y/barrelRadius;

    if (!paintReady) revealCopy(currentColumn,rollerY,stroke,stride);
    if (t >= 1 && !paintReady) {
      paintReady = true;
      palette.hidden = false;
    }
    const scroll = motion.matches ? 0 : T.MathUtils.clamp(-frameTop/copyBounds.height,0,1);
    const retreat = ease(T.MathUtils.clamp((t-.81)/.19,0,1));
    camera.position.set(0, -.34*scroll, distance+.26*retreat+.92*scroll);
    // With a fixed camera, only the strip between consecutive roller positions changes.
    const stationary = scroll === 0 && retreat === 0;
    const center = .5+roller.position.x/width;
    if (frameTop < -160) {
      const visibleHeight = Math.max(1,Math.ceil(copyBounds.height+frameTop+160));
      renderer.setScissor(0,0,Math.ceil(copyBounds.width),visibleHeight);
      renderer.setScissorTest(true);
    } else if (stationary && previousRoller !== null) {
      const padding = (paint.right-paint.left)/(2*columns)+.06+.29/width;
      const left = Math.max(0,Math.floor((Math.min(previousRoller,center)-padding)*copyBounds.width));
      const right = Math.ceil((Math.max(previousRoller,center)+padding)*copyBounds.width);
      renderer.setScissor(left,0,Math.max(1,right-left),Math.ceil(copyBounds.height));
      renderer.setScissorTest(true);
    }
    renderer.render(scene,camera);
    renderer.setScissorTest(false);
    previousRoller = stationary ? center : null;
    if (!warmingUp && t < 1 && visible) schedule();
  }
  function revealCopy(currentColumn,rollerY,stroke,stride) {
    const movingDown = currentColumn%2 === 0;
    const leftOfStroke = paint.left+(paint.right-paint.left)*currentColumn/columns;
    const toCopyX = coordinate => T.MathUtils.clamp(coordinate*copyBounds.width-copyBounds.left,-6,copyBounds.right);
    const copyEdge = toCopyX(leftOfStroke);
    const strokeEdge = toCopyX(leftOfStroke+(paint.right-paint.left)/columns);
    const top = -6;
    const bottom = copyBounds.bottom;
    const relativeY = rollerY*copyBounds.height-copyBounds.top;
    const boundary = T.MathUtils.clamp(relativeY,top,bottom);
    const front = stroke === 0 ? copyEdge : strokeEdge;
    const upperEdge = movingDown ? front : copyEdge;
    const lowerEdge = movingDown ? copyEdge : front;
    copy.style.visibility = !paintReady && (front <= 0 || (copyEdge <= 0 && boundary <= 0)) ? "hidden" : "";
    copy.style.clipPath = paintReady || stride >= columns ? "" :
      `polygon(-6px ${top}px, ${upperEdge}px ${top}px, ${upperEdge}px ${boundary}px, ${lowerEdge}px ${boundary}px, ${lowerEdge}px ${bottom}px, -6px ${bottom}px)`;
    if (copy.inert !== (stride < 1)) copy.inert = stride < 1;
  }
  function schedule() {
    if (!warmingUp && !pending) pending = requestAnimationFrame(render);
  }

  layout();
  measureCopy();
  render(performance.now());
  // Start the motion clock after the GPU has finished the first full room.
  const gl = renderer.getContext();
  const fence = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
  gl.flush();
  function begin(now) {
    if (fence && gl.clientWaitSync(fence,0,0) === gl.TIMEOUT_EXPIRED) {
      requestAnimationFrame(begin);
      return;
    }
    if (fence) gl.deleteSync(fence);
    warmingUp = false;
    if (gl.isContextLost()) return;
    frame.classList.add("is-3d");
    start = now;
    schedule();
  }
  requestAnimationFrame(begin);
  const sizes = new ResizeObserver(() => {
    if (frame.clientWidth !== Math.round(copyBounds.width) || frame.clientHeight !== Math.round(copyBounds.height)) layout();
    measureCopy();
    schedule();
  });
  sizes.observe(frame);
  sizes.observe(copy);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) schedule();
  }).observe(frame);
  window.addEventListener("scroll",() => { if (visible) schedule(); },{passive:true});
  tones.forEach(button => {
    button.style.setProperty("--tone",button.dataset.color);
    button.addEventListener("click",() => {
      if (button.getAttribute("aria-pressed") === "true") return;
      tones.forEach(item => item.setAttribute("aria-pressed",String(item === button)));
      palette.querySelector("output").value = button.getAttribute("aria-label");
      nap.color.set(button.dataset.color).multiplyScalar(2);
      wallUniforms.baseCoat.value.copy(wallUniforms.pigment.value);
      wallUniforms.repaint.value = 1;
      wallUniforms.pigment.value.set(button.dataset.color).convertLinearToSRGB();
      previousRoller = null;
      start = performance.now();
      active = !motion.matches;
      schedule();
    });
  });
  motion.addEventListener("change",() => { active = false; schedule(); });
  canvas.addEventListener("webglcontextlost",event => {
    event.preventDefault();
    cancelAnimationFrame(pending);
    pending = 0;
    active = false;
    frame.classList.remove("is-3d");
    copy.style.clipPath = "";
    copy.inert = false;
    copy.style.visibility = "";
    palette.hidden = true;
  });
  canvas.addEventListener("webglcontextrestored",() => {
    frame.classList.add("is-3d");
    palette.hidden = !paintReady;
    schedule();
  });
})();

