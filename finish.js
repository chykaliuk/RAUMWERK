(() => {
  const T = window.THREE;
  const canvas = document.querySelector("#scraper");
  const section = canvas.closest(".workshop");
  const photos = [...document.querySelectorAll(".project-grid img")];
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const serviceObserver = new IntersectionObserver(entries => {
    for (const entry of entries) entry.target.classList.toggle("in-view",entry.isIntersecting);
  }, {rootMargin:"-10% 0px -24%"});
  document.querySelectorAll(".service").forEach(item => serviceObserver.observe(item));

  let renderer;
  try {
    renderer = new T.WebGLRenderer({canvas,alpha:true,antialias:true});
  } catch {
    return;
  }
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-5,5,5,-5,.1,80);
  camera.position.z = 30;
  const tool = new T.Group();
  scene.add(tool);
  const light = new T.DirectionalLight(0xffefd7,2.4);
  light.position.set(-5,7,10);
  scene.add(light,new T.HemisphereLight(0xffffef,0xb3937b,1.35));

  // The cut edge, chips and tool share a single moving coordinate system.
  const layer = new T.ShaderMaterial({
    uniforms:{cut:{value:0},samples:{value:makeNoiseGrid(T,32.67,78.13,4567.8)}},
    vertexShader:`
      varying vec2 point;
      void main(){
        point=uv;
        gl_Position=vec4(uv*2.-1.,0.9,1.);
      }`,
    fragmentShader:`
      varying vec2 point;
      uniform float cut;
      uniform sampler2D samples;
      float hash(vec2 p){return fract(sin(dot(p,vec2(32.67,78.13)))*4567.8);}
      float noise(vec2 p){
        vec2 i=floor(p), f=smoothstep(0.,1.,fract(p));
        return texture2D(samples,(i+f+.5)/256.).r;
      }
      void main(){
        float grit=hash(gl_FragCoord.xy);
        float relief=noise(point*34.)*.035+noise(point*150.)*.012+grit*.005;
        float edge=point.y-cut+.13*(point.x-.5)-relief;
        if(edge>0.)discard;
        float glow=.16*point.y-.08*point.x+.055*noise(point*7.)+.045*grit;
        vec3 clay=vec3(.59,.265,.15)+glow+relief;
        clay+=.24*smoothstep(-.009,0.,edge);
        clay-=.09*exp(-abs(edge)*32.);
        gl_FragColor=vec4(clay,1.);
      }`
  });
  scene.add(new T.Mesh(new T.PlaneGeometry(1,1),layer));
  function part(geometry,material,x,y,z) {
    const object = new T.Mesh(geometry,material);
    object.position.set(x,y,z);
    tool.add(object);
    return object;
  }
  const metal = new T.MeshPhongMaterial({color:0xb9bec1,specular:0xffffff,shininess:28});
  const grip = new T.MeshStandardMaterial({color:0x25382e,roughness:.48});
  const brass = new T.MeshStandardMaterial({color:0xd1924e});
  const blade = new T.Shape();
  blade.moveTo(-2.2,0);
  blade.lineTo(2.2,0);
  blade.lineTo(1.95,1.56);
  blade.lineTo(-1.95,1.56);
  blade.closePath();
  const brushedSteel = new T.ShaderMaterial({
    uniforms:{shine:{value:0}},
    vertexShader:`
      varying vec3 local;
      void main(){
        local=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform float shine;
      varying vec3 local;
      void main(){
        float x=local.x+local.y*.38+shine;
        float reflection=.68+.16*cos(x*2.)+.19*exp(-abs(x-.24)*6.);
        float grain=fract(sin(floor(local.y*220.))*4375.5)*.07;
        float scratch=step(.994,fract(sin(floor((local.x+.18*local.y)*180.))*953.1));
        float bevel=.15*exp(-abs(local.y-.06)*46.);
        vec3 steel=vec3(.96,.98,1.)*(reflection+grain-.1*local.y+bevel+scratch*.08);
        steel*=1.-.52*smoothstep(1.13,1.48,local.y);
        gl_FragColor=vec4(steel,1.);
      }`
  });
  const plate = part(new T.ExtrudeGeometry(blade,{depth:.045,bevelSize:.025,bevelThickness:.025,bevelSegments:2}),brushedSteel,0,0,.1);
  plate.rotation.x = .27;
  part(new T.BoxGeometry(4.4,.065,.09),metal,0,.03,.16);
  part(new T.BoxGeometry(4.05,.23,.22),grip,0,1.45,.56);
  const ferrule = [[.57,1.43],[.56,1.56],[.46,1.61],[.31,1.78],[.27,1.94],[.32,2.03]];
  const handle = [[.33,2],[.39,2.09],[.39,2.19],[.32,2.27],[.26,2.51],[.27,2.84],[.34,3.54],[.35,3.95],[.32,4.14],[.22,4.28],[0,4.33]];
  function turned(profile,material,z) {
    const shape = new T.LatheGeometry(profile.map(point=>new T.Vector2(...point)),40);
    part(shape,material,0,0,z).scale.z = .76;
  }
  turned(ferrule,metal,.65);
  turned(handle,grip,.72);
  const rubber = new T.MeshStandardMaterial({color:0x151f19,roughness:.86});
  for (let i=0;i<9;i++) {
    const radius = .283+i*.009;
    const ridge = part(new T.TorusGeometry(radius,.015,8,32),rubber,0,2.91+i*.113,.72);
    ridge.rotation.x = Math.PI/2;
    ridge.scale.y = .76;
  }
  part(new T.CylinderGeometry(.36,.33,.09,32),brass,0,2.04,.72).scale.z=.76;
  part(new T.TorusGeometry(.09,.025,10,24),brass,0,4.02,.965);
  part(new T.CircleGeometry(.085,24),rubber,0,4.02,.967);
  for (const x of [-1.65,-.79,.79,1.65]) {
    part(new T.SphereGeometry(.071,16,10),metal,x,1.46,.68);
    part(new T.BoxGeometry(.089,.014,.017),rubber,x,1.46,.748).rotation.z=x;
  }
  const shade = new T.MeshBasicMaterial({color:0x281505,transparent:true,opacity:.22,depthWrite:false});
  part(new T.PlaneGeometry(4.33,1.57),shade,.15,.65,.02);
  part(new T.CapsuleGeometry(.36,2.7,6,12),shade,.24,2.72,.03);
  const fragment = new T.DodecahedronGeometry(1);
  const plaster = new T.MeshStandardMaterial({color:0xd08358,flatShading:true});
  const flakes = new T.InstancedMesh(fragment,plaster,42);
  flakes.frustumCulled = false;
  tool.add(flakes);
  const chip = new T.Object3D();
  let lastCut, pending, lastTime;
  function draw(now) {
    pending = 0;
    canvas.hidden = motion.matches;
    if (motion.matches) {
      photos.forEach(photo => photo.style.removeProperty("--tilt"));
      return;
    }
    const screen = innerHeight;
    const top = section.getBoundingClientRect().top;
    const positions = photos.map(photo => photo.getBoundingClientRect().top);
    photos.forEach((photo,i) => {
      const tilt = T.MathUtils.clamp((positions[i]/screen-.54)*30,0,15)+"deg";
      if (photo.style.getPropertyValue("--tilt") !== tilt) photo.style.setProperty("--tilt",tilt);
    });
    const target = T.MathUtils.clamp((.97-top/screen)/.88,0,1);
    const dt = Math.min(now-lastTime,42);
    lastTime = now;
    let progress = target;
    if (lastCut !== undefined && Math.abs(target-lastCut)>.0005 && Math.abs(target-lastCut)<.45) {
      progress = T.MathUtils.lerp(lastCut,target,1-Math.exp(-dt/45));
      schedule();
    }
    if (progress === lastCut) return;
    lastCut = progress;
    const cut = 1.08-progress*1.25;
    layer.uniforms.cut.value = cut;
    const height = camera.top*2;
    const x = Math.sin(progress*Math.PI*2.35)*1.95;
    tool.position.set(x,(cut-.48-.013*x)*height,1);
    tool.rotation.z = -.13+Math.sin(progress*12)*.045;
    tool.rotation.x = .2+.12*Math.cos(progress*9);
    tool.rotation.y = Math.sin(progress*7)*.22;
    brushedSteel.uniforms.shine.value = tool.rotation.y*6;
    tool.visible = progress>0 && progress<1;
    for (let i=0;i<flakes.count;i++) {
      const fall = (i*.619+progress*6)%1;
      chip.scale.set(.04+(i%6)*.035,.035+(i%4)*.03,.04);
      chip.position.set(Math.sin(i*53)*2.1+fall*.24,-fall*fall*2.3,.22+fall*.35);
      chip.rotation.set(i+fall*6,i,fall*4);
      chip.updateMatrix();
      flakes.setMatrixAt(i,chip.matrix);
    }
    flakes.instanceMatrix.needsUpdate = true;
    renderer.render(scene,camera);
  }
  function schedule() {
    if (!pending) pending = requestAnimationFrame(draw);
  }
  // Warm up all materials before the tool first crosses the viewport.
  renderer.setSize(2,2,false);
  renderer.render(scene,camera);
  new ResizeObserver(() => {
    const {clientWidth,clientHeight} = canvas.parentElement;
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.35));
    renderer.setSize(clientWidth,clientHeight,false);
    camera.top = 5*clientHeight/clientWidth;
    camera.bottom = -camera.top;
    camera.updateProjectionMatrix();
    lastCut = undefined;
    schedule();
  }).observe(canvas.parentElement);
  addEventListener("scroll",schedule,{passive:true});
  motion.addEventListener("change",schedule);
})();
