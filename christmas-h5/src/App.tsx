import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';

type Mode = 'tree' | 'burst';
const GOLD = new THREE.Color('#f6c96b');

function makeTree(count: number) {
  const tree = new Float32Array(count * 3), cloud = new Float32Array(count * 3), colors = new Float32Array(count * 3), sizes = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const t = Math.random(), y = t * 5.9 - 2.75, radius = (1 - t) * 1.75 + .08;
    const a = i * 2.39996 + Math.random() * .65, r = radius * Math.sqrt(Math.random());
    tree[i*3] = Math.cos(a) * r; tree[i*3+1] = y; tree[i*3+2] = Math.sin(a) * r;
    const u = Math.random(), v = Math.random(), theta = 2*Math.PI*u, phi = Math.acos(2*v-1), d = 2.2 + Math.random()*3.7;
    cloud[i*3] = d*Math.sin(phi)*Math.cos(theta); cloud[i*3+1] = d*Math.cos(phi); cloud[i*3+2] = d*Math.sin(phi)*Math.sin(theta);
    const c = GOLD.clone().lerp(new THREE.Color(Math.random()>.82?'#fff0bf':'#b77a2d'), Math.random()*.55);
    colors[i*3]=c.r; colors[i*3+1]=c.g; colors[i*3+2]=c.b; sizes[i]=Math.random();
  }
  return {tree, cloud, colors, sizes};
}

export default function App() {
  const mount = useRef<HTMLDivElement>(null), video = useRef<HTMLVideoElement>(null), handRef = useRef<HandLandmarker|null>(null), lastGesture = useRef('');
  const gestureRotation = useRef<(delta:number)=>void>(()=>{}), burstPulse = useRef(0), gestureCooldown = useRef(0), swipeCooldown = useRef(0), previousPalmX = useRef<number|null>(null);
  const [mode,setMode] = useState<Mode>('tree'), [camera,setCamera] = useState(false), [status,setStatus] = useState('触摸屏幕，开启你的圣诞奇迹'), [snow,setSnow] = useState(true), [theme,setTheme] = useState(0);
  const modeRef = useRef(mode); modeRef.current = mode; const themeRef = useRef(theme); themeRef.current = theme; const snowRef = useRef(snow); snowRef.current = snow;

  useEffect(() => {
    if (!mount.current) return;
    const host = mount.current, scene = new THREE.Scene(); scene.background = new THREE.Color('#080706');
    const camera3d = new THREE.PerspectiveCamera(42, host.clientWidth/host.clientHeight, .1, 100); camera3d.position.set(0, .25, 10.5);
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({antialias:true, alpha:false, powerPreference:'high-performance'});
    } catch (error) {
      console.error('Three.js WebGL 初始化失败：', error);
      setStatus('当前浏览器无法启动 3D 图形，请使用最新版 Safari 或 Chrome');
      host.innerHTML = '<div class="scene-fallback"><div class="fallback-star">✦</div><div class="fallback-tree">🎄</div><p>请尝试更新浏览器或关闭省电模式</p></div>' ;
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5)); renderer.setSize(Math.max(host.clientWidth, 1), Math.max(host.clientHeight, 1)); renderer.outputColorSpace=THREE.SRGBColorSpace; host.appendChild(renderer.domElement);
    const group = new THREE.Group(); scene.add(group);
    const count = window.innerWidth < 600 ? 3800 : 6500, data=makeTree(count), geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.BufferAttribute(data.tree.slice(),3)); geometry.setAttribute('color',new THREE.BufferAttribute(data.colors,3));
    const material=new THREE.PointsMaterial({size:.035, vertexColors:true, transparent:true, opacity:.96, depthWrite:false, blending:THREE.AdditiveBlending, sizeAttenuation:true});
    const points=new THREE.Points(geometry,material); group.add(points);
    const ornaments = new THREE.Group(); group.add(ornaments);
    for(let i=0;i<26;i++){const t=.12+Math.random()*.78, y=t*5.9-2.75, r=(1-t)*1.75+.08, a=Math.random()*Math.PI*2; const ball=new THREE.Mesh(new THREE.SphereGeometry(.045+Math.random()*.035,10,10),new THREE.MeshBasicMaterial({color:i%3===0?'#fff0c2':i%3===1?'#c78d3c':'#8d3324'}));ball.position.set(Math.cos(a)*r,y,Math.sin(a)*r);ornaments.add(ball);}
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(.23,1),new THREE.MeshBasicMaterial({color:'#fff0b5'})); star.position.y=3.28; group.add(star);
    const snowCount=500, snowGeo=new THREE.BufferGeometry(), snowPos=new Float32Array(snowCount*3); for(let i=0;i<snowCount;i++){snowPos[i*3]=(Math.random()-.5)*9;snowPos[i*3+1]=(Math.random()-.5)*10;snowPos[i*3+2]=(Math.random()-.5)*5;} snowGeo.setAttribute('position',new THREE.BufferAttribute(snowPos,3)); const snowPoints=new THREE.Points(snowGeo,new THREE.PointsMaterial({color:'#f5e9d0',size:.018,transparent:true,opacity:.6}));scene.add(snowPoints);
    const ambient=new THREE.AmbientLight('#fff0d0',1.1);scene.add(ambient); const light=new THREE.PointLight('#e7ad54',16,16);light.position.set(2,3,4);scene.add(light);
    let frame=0, raf=0, down=false, px=0, py=0, rotY=0, rotX=0, scale=1, pinch=0, appliedTheme=0;
    gestureRotation.current=(delta:number)=>{rotY+=delta;};
    const pos=geometry.attributes.position as THREE.BufferAttribute;
    const pointerDown=(e:PointerEvent)=>{down=true;px=e.clientX;py=e.clientY;}; const pointerMove=(e:PointerEvent)=>{if(!down)return;rotY+=(e.clientX-px)*.006;rotX+=(e.clientY-py)*.003;rotX=THREE.MathUtils.clamp(rotX,-.35,.35);px=e.clientX;py=e.clientY;}; const pointerUp=()=>down=false;
    const touchStart=(e:TouchEvent)=>{if(e.touches.length===2)pinch=Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY);}; const touchMove=(e:TouchEvent)=>{if(e.touches.length===2){const d=Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY);if(pinch)scale=THREE.MathUtils.clamp(scale+(d-pinch)*.004,.72,1.55);pinch=d;}};
    renderer.domElement.addEventListener('pointerdown',pointerDown);window.addEventListener('pointermove',pointerMove);window.addEventListener('pointerup',pointerUp);renderer.domElement.addEventListener('touchstart',touchStart,{passive:true});renderer.domElement.addEventListener('touchmove',touchMove,{passive:true});
    const animate=()=>{raf=requestAnimationFrame(animate);if(themeRef.current!==appliedTheme){appliedTheme=themeRef.current;const palettes=[['#f6c96b','#b77a2d','#fff0bf'],['#b8d69a','#4d8b62','#f4e8b8'],['#b7d9ef','#6d91c5','#f7f5e9']];const palette=palettes[appliedTheme%palettes.length].map(c=>new THREE.Color(c));for(let j=0;j<count;j++){const c=palette[j%palette.length];data.colors[j*3]=c.r;data.colors[j*3+1]=c.g;data.colors[j*3+2]=c.b;} (geometry.attributes.color as THREE.BufferAttribute).needsUpdate=true;}const target=modeRef.current==='tree'?data.tree:data.cloud;const arr=pos.array as Float32Array;for(let i=0;i<count*3;i++)arr[i]=THREE.MathUtils.lerp(arr[i],target[i],.055);pos.needsUpdate=true;group.rotation.y=rotY+Math.sin(frame*.003)*.08;group.rotation.x=rotX;burstPulse.current*=.94;group.scale.setScalar(scale*(1+burstPulse.current*.32));star.rotation.y+=.012;star.rotation.z+=.006;star.scale.setScalar(1+Math.sin(frame*.06)*.08);if(snowRef.current){const a=snowGeo.attributes.position as THREE.BufferAttribute;for(let i=0;i<snowCount;i++){a.array[i*3+1]-=.012;if(a.array[i*3+1]<-5)a.array[i*3+1]=5;}a.needsUpdate=true;snowPoints.visible=true;}else snowPoints.visible=false;renderer.render(scene,camera3d);frame++;};animate();
    const resize=()=>{camera3d.aspect=host.clientWidth/host.clientHeight;camera3d.updateProjectionMatrix();renderer.setSize(host.clientWidth,host.clientHeight);};window.addEventListener('resize',resize);
    (host as any).__cleanup=()=>{cancelAnimationFrame(raf);window.removeEventListener('resize',resize);renderer.domElement.removeEventListener('pointerdown',pointerDown);window.removeEventListener('pointermove',pointerMove);window.removeEventListener('pointerup',pointerUp);renderer.domElement.removeEventListener('touchstart',touchStart);renderer.domElement.removeEventListener('touchmove',touchMove);geometry.dispose();material.dispose();snowGeo.dispose();renderer.dispose();renderer.domElement.remove();};
    return ()=>{(host as any).__cleanup?.();};
  },[]);

  useEffect(()=>{if(!camera||!video.current)return;let alive=true;let stream:MediaStream|null=null;let raf=0;let fireTimer=0;const start=async()=>{try{setStatus('正在启动摄像头…');stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:640,height:480},audio:false});if(!alive)return;video.current!.srcObject=stream;await video.current!.play();const vision=await FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm');handRef.current=await HandLandmarker.createFromOptions(vision,{baseOptions:{modelAssetPath:'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',delegate:'GPU'},runningMode:'VIDEO',numHands:2});setStatus('手势已就绪 · 握拳聚合，张掌散开，OK 切换主题');const detect=()=>{if(!alive||!video.current||!handRef.current)return;const result=handRef.current.detectForVideo(video.current,performance.now());const hands=result.landmarks??[];const now=performance.now();if(hands.length>=2){const x1=hands[0][9].x,x2=hands[1][9].x;const spread=Math.abs(x1-x2);if(spread>.38&&now>gestureCooldown.current){gestureCooldown.current=now+1500;burstPulse.current=1;setMode('burst');setStatus('✨ 双手张开 · 星尘绽放');window.clearTimeout(fireTimer);fireTimer=window.setTimeout(()=>{if(alive)setMode('tree');},1500);}}else if(hands.length===1){const lm=hands[0],wrist=lm[0],palmX=lm[9].x;const tips=[8,12,16,20],bases=[5,9,13,17];const extended=tips.map((tip,i)=>Math.hypot(lm[tip].x-wrist.x,lm[tip].y-wrist.y)>Math.hypot(lm[bases[i]].x-wrist.x,lm[bases[i]].y-wrist.y)*1.22);const extendedCount=extended.filter(Boolean).length;const okDistance=Math.hypot(lm[4].x-lm[8].x,lm[4].y-lm[8].y);const isOk=okDistance<.055&&extended[1]&&extended[2]&&extended[3];if(previousPalmX.current!==null){const dx=palmX-previousPalmX.current;if(Math.abs(dx)>.055&&now>swipeCooldown.current){gestureRotation.current(dx>0?-.42:.42);swipeCooldown.current=now+650;setStatus(dx>0?'👋 向右挥手 · 圣诞树旋转':'👋 向左挥手 · 圣诞树旋转');}}previousPalmX.current=palmX;const g=isOk?'ok':extendedCount<=1?'fist':extendedCount>=4?'open':extendedCount===3?'fire':extendedCount===2?'snow':'other';if(g!==lastGesture.current){lastGesture.current=g;if(g==='ok'&&now>gestureCooldown.current){gestureCooldown.current=now+900;setTheme(v=>(v+1)%3);setStatus('🎨 OK 手势 · 已切换圣诞主题');}else if(g==='fist'){setMode('tree');setStatus('✊ 握拳 · 粒子聚合');}else if(g==='open'){setMode('burst');setStatus('🖐 张开手掌 · 粒子散开');}else if(g==='fire'&&now>gestureCooldown.current){gestureCooldown.current=now+1400;burstPulse.current=1;setMode('burst');setStatus('✨ 三指手势 · 烟花绽放');window.clearTimeout(fireTimer);fireTimer=window.setTimeout(()=>{if(alive)setMode('tree');},1600);}else if(g==='snow'){setSnow(v=>!v);setStatus('❄ 两指手势 · 切换飘雪');}}}else{previousPalmX.current=null;lastGesture.current='';}raf=requestAnimationFrame(detect);};detect();}catch(e){console.error(e);setStatus('摄像头不可用，请检查 HTTPS 和权限；触屏操作仍可使用');setCamera(false);}};start();return()=>{alive=false;cancelAnimationFrame(raf);window.clearTimeout(fireTimer);stream?.getTracks().forEach(t=>t.stop());handRef.current?.close();handRef.current=null;previousPalmX.current=null;};},[camera]);

  const fireworks=()=>{setMode('burst');setStatus('✨ 星尘已绽放');window.setTimeout(()=>setMode('tree'),1800);};
  return <main className="app"><div className="scene" ref={mount}/><div className="vignette"/><header className="top"><div className="brand">NOËL <span>✦</span></div><div className="year">A LITTLE CHRISTMAS MAGIC · 2026</div></header><section className="hero"><p className="eyebrow">LET THE MAGIC BEGIN</p><h1>Merry <em>Christmas</em></h1><p className="sub">愿每一束微光，都照亮心中的愿望</p></section><div className="hint"><span className="pulse"/> {status}</div><div className="controls"><button className={mode==='tree'?'active':''} onClick={()=>setMode('tree')}><b>✦</b><span>聚合</span></button><button className={mode==='burst'?'active':''} onClick={()=>setMode('burst')}><b>✧</b><span>散开</span></button><button onClick={fireworks}><b>✺</b><span>烟花</span></button><button className={snow?'active':''} onClick={()=>setSnow(v=>!v)}><b>❄</b><span>飘雪</span></button><button onClick={()=>setTheme(v=>(v+1)%3)}><b>◉</b><span>主题</span></button></div><div className="bottom"><button className={`camera ${camera?'on':''}`} onClick={()=>setCamera(v=>!v)}>{camera?'◉ 关闭手势识别':'◎ 开启摄像头手势'}</button><p>握拳聚合 · 张掌散开 · OK 换主题 · 左右挥手旋转</p><p>双手张开绽放 · 两指切换飘雪 · 单指拖动 / 双指缩放</p></div><video ref={video} className="hidden-video" playsInline muted/><div className="corner">MADE WITH ✦ FOR YOU</div></main>;
}
