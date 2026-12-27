(() => {
  const canvas = document.querySelector("#paint-studio");
  const map = document.querySelector(".map");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const T = window.THREE;
  let renderer;
  let brush, display, camera, scene;
  let pending = false;

  function mesh(parent, geometry, material, x, y, z) {
    const item = new T.Mesh(geometry,material);
    item.position.set(x,y,z);
    parent.add(item);
    return item;
  }
  const finish = (color,roughness=.54) => new T.MeshStandardMaterial({color,roughness});
  const steel = new T.MeshPhongMaterial({color:0xbab9af,specular:0xffffff,shininess:22});
  const green = finish(0x294b37,.24);
  const shadow = new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 coord;
      void main(){
        coord=uv-.5;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 coord;
      void main(){gl_FragColor=vec4(.19,.12,.04,.45*(1.-smoothstep(.07,.49,length(coord))));}`
  });
  function pot(x,z,radius,height,paint) {
    const group = new T.Group();
    group.position.set(x,0,z);
    display.add(group);
    const cylinder = (r,h,material,y) => mesh(group,new T.CylinderGeometry(r,r,h,64),material,0,y,0);
    const ring = (r,y) => {
      mesh(group,new T.TorusGeometry(r,.038,8,64),steel,0,y,0).rotation.x = Math.PI/2;
    };
    mesh(group,new T.PlaneGeometry(radius*4,radius*3.5),shadow,.21,0,.06).rotation.x = -Math.PI/2;
    cylinder(radius,height,steel,height/2);
    cylinder(radius+.004,height*.87,finish(0xf1dfbc),height*.5);
    cylinder(radius+.009,height*.56,paint,height*.39);
    cylinder(radius*.94,.018,paint,height+.009);
    ring(radius,height);
    ring(radius*.92,height+.014);
    ring(radius,.05);
    const wire = [];
    for (let i=0;i<=24;i++) {
      const angle = Math.PI*i/24;
      const depth = Math.sin(angle)*radius;
      wire.push(new T.Vector3((radius+.07)*Math.cos(angle),height*.76-depth*.52,depth*1.13));
    }
    mesh(group,new T.TubeGeometry(new T.CatmullRomCurve3(wire),40,.018,6),steel,0,0,0);
    for (const end of wire.filter((_,i)=>i===0 || i===24)) {
      mesh(group,new T.SphereGeometry(.09,16,10),steel,end.x,end.y,0);
    }
  }
  function setup() {
    try {
      renderer = new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:"low-power"});
    } catch {
      return;
    }
    canvas.hidden = false;
    scene = new T.Scene();
    camera = new T.OrthographicCamera(-4.6,4.6,2.3,-2.3,.1,50);
    camera.position.set(0,7,12);
    camera.lookAt(0,1.66,0);
    display = new T.Group();
    scene.add(display,new T.HemisphereLight(0xfff9ec,0xb9987e,1.6));
    const key = new T.DirectionalLight(0xfff5e1,2.25);
    key.position.set(-5,7,3);
    scene.add(key);
    pot(-2.28,.15,.86,1.51,finish(0xb95e3c,.3));
    pot(-.24,-.47,1.14,1.96,green);
    pot(1.7,.58,.82,1.21,finish(0x8c955f,.35));
    brush = new T.Group();
    display.add(brush);
    const wood = finish(0xc9894c);
    const hair = finish(0xe4c28d);
    const bristles = mesh(brush,new T.BoxGeometry(.78,.68,.21),hair,0,.34,0);
    mesh(brush,new T.BoxGeometry(.79,.3,.22),green,0,.15,0);
    for (let i=0;i<22;i++) {
      const length = .035+.11*Math.sin(i*37)**2;
      mesh(bristles,new T.BoxGeometry(.036,length,.012),green,(i-10.5)*.035,-.04+length/2,.107);
    }
    mesh(brush,new T.BoxGeometry(.83,.46,.26),steel,0,.86,0);
    for (const x of [-.29,.29]) mesh(brush,new T.SphereGeometry(.036,10,6),steel,x,.93,.133);
    mesh(brush,new T.BoxGeometry(.79,.18,.23),wood,0,1.17,0);
    const profile = [[.39,1.24],[.31,1.32],[.16,1.45],[.105,1.65],[.145,2.31],[.125,2.42],[0,2.49]];
    const handle = mesh(brush,new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),32),wood,0,0,0);
    handle.scale.z = .45;
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.4));
    new ResizeObserver(() => {
      renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);
      schedule();
    }).observe(canvas);
    addEventListener("scroll",schedule,{passive:true});
    motion.addEventListener("change",schedule);
    schedule();
  }
  function draw() {
    pending = false;
    const mapTop = map.getBoundingClientRect().top/innerHeight;
    const angle = motion.matches ? 0 : T.MathUtils.clamp((mapTop-.4)*32,0,20);
    map.style.setProperty("--map-angle",angle+"deg");
    const bounds = canvas.getBoundingClientRect();
    if (bounds.bottom<0 || bounds.top>innerHeight) return;
    const progress = motion.matches ? .55 : T.MathUtils.clamp(1-bounds.top/innerHeight,0,1);
    display.rotation.y = (progress-.5)*.49;
    const lift = Math.sin(Math.PI*progress)**2;
    brush.position.set(-.3,1.5+lift*.63,-.48);
    brush.rotation.z = -.37-lift*.52;
    renderer.render(scene,camera);
  }
  function schedule() {
    if (!pending) {
      pending = true;
      requestAnimationFrame(draw);
    }
  }
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    setup();
  },{rootMargin:"450px"});
  observer.observe(canvas.parentElement);
})();
