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
  const mount = useRef<HTMLDivElement>(null), video = useRef<HTMLVideoElement>(null), handRef = useRef<HandLandmarker|null>(null);
  const burstPulse = useRef(0);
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
    const pos=geometry.attributes.position as THREE.BufferAttribute;
    const pointerDown=(e:PointerEvent)=>{down=true;px=e.clientX;py=e.clientY;}; const pointerMove=(e:PointerEvent)=>{if(!down)return;rotY+=(e.clientX-px)*.006;rotX+=(e.clientY-py)*.003;rotX=THREE.MathUtils.clamp(rotX,-.35,.35);px=e.clientX;py=e.clientY;}; const pointerUp=()=>down=false;
    const touchStart=(e:TouchEvent)=>{if(e.touches.length===2)pinch=Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY);}; const touchMove=(e:TouchEvent)=>{if(e.touches.length===2){const d=Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY);if(pinch)scale=THREE.MathUtils.clamp(scale+(d-pinch)*.004,.72,1.55);pinch=d;}};
    renderer.domElement.addEventListener('pointerdown',pointerDown);window.addEventListener('pointermove',pointerMove);window.addEventListener('pointerup',pointerUp);renderer.domElement.addEventListener('touchstart',touchStart,{passive:true});renderer.domElement.addEventListener('touchmove',touchMove,{passive:true});
    const animate=()=>{raf=requestAnimationFrame(animate);if(themeRef.current!==appliedTheme){appliedTheme=themeRef.current;const palettes=[['#f6c96b','#b77a2d','#fff0bf'],['#b8d69a','#4d8b62','#f4e8b8'],['#b7d9ef','#6d91c5','#f7f5e9']];const palette=palettes[appliedTheme%palettes.length].map(c=>new THREE.Color(c));for(let j=0;j<count;j++){const c=palette[j%palette.length];data.colors[j*3]=c.r;data.colors[j*3+1]=c.g;data.colors[j*3+2]=c.b;} (geometry.attributes.color as THREE.BufferAttribute).needsUpdate=true;}const isBurst=modeRef.current==='burst';const target=isBurst?data.cloud:data.tree;const arr=pos.array as Float32Array;const travel=isBurst?.085:.105;for(let i=0;i<count*3;i++)arr[i]=THREE.MathUtils.lerp(arr[i],target[i],travel);pos.needsUpdate=true;material.size=isBurst?.052:.038;material.opacity=isBurst?.99:.9;group.rotation.y=rotY+Math.sin(frame*.003)*.08;group.rotation.x=rotX;burstPulse.current*=.94;group.scale.setScalar(scale*(isBurst?1.035:1)*(1+burstPulse.current*.62));star.rotation.y+=.012;star.rotation.z+=.006;star.scale.setScalar(1+Math.sin(frame*.06)*.08);if(snowRef.current){const a=snowGeo.attributes.position as THREE.BufferAttribute;for(let i=0;i<snowCount;i++){a.array[i*3+1]-=.012;if(a.array[i*3+1]<-5)a.array[i*3+1]=5;}a.needsUpdate=true;snowPoints.visible=true;}else snowPoints.visible=false;renderer.render(scene,camera3d);frame++;};animate();
    const resize=()=>{camera3d.aspect=host.clientWidth/host.clientHeight;camera3d.updateProjectionMatrix();renderer.setSize(host.clientWidth,host.clientHeight);};window.addEventListener('resize',resize);
    (host as any).__cleanup=()=>{cancelAnimationFrame(raf);window.removeEventListener('resize',resize);renderer.domElement.removeEventListener('pointerdown',pointerDown);window.removeEventListener('pointermove',pointerMove);window.removeEventListener('pointerup',pointerUp);renderer.domElement.removeEventListener('touchstart',touchStart);renderer.domElement.removeEventListener('touchmove',touchMove);geometry.dispose();material.dispose();snowGeo.dispose();renderer.dispose();renderer.domElement.remove();};
    return ()=>{(host as any).__cleanup?.();};
  },[]);

  const fireworks=()=>{setMode('burst');setStatus('✨ 星尘已绽放');window.setTimeout(()=>setMode('tree'),1800);};

  useEffect(() => {
    if (!camera) return;
    let alive = true;
    let stream: MediaStream | null = null;
    let raf = 0;
    let lastFrame = 0;
    let burstTimer = 0;
    let candidate = '';
    let candidateFrames = 0;
    let activeGesture = '';

    const stopWithMessage = (message: string) => {
      if (!alive) return;
      setStatus(message);
      setCamera(false);
    };

    const start = async () => {
      try {
        if (!window.isSecureContext) {
          stopWithMessage('摄像头需要 HTTPS 页面，请通过正式网站打开');
          return;
        }
        if (!navigator.mediaDevices?.getUserMedia) {
          stopWithMessage('当前微信内置浏览器不支持实时摄像头，请尝试右上角用系统浏览器打开');
          return;
        }
        setStatus('正在请求摄像头权限…');
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: 'user', width: { ideal: 480 }, height: { ideal: 360 }, frameRate: { ideal: 24, max: 30 } }
        });
        if (!alive || !video.current) return;
        video.current.srcObject = stream;
        video.current.muted = true;
        video.current.playsInline = true;
        await video.current.play();

        setStatus('摄像头已连接，正在加载手势模型…');
        const vision = await FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm'
        );
        if (!alive) return;
        const modelAssetPath = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
        handRef.current = await HandLandmarker.createFromOptions(vision, {
          runningMode: 'VIDEO',
          numHands: 2,
          minHandDetectionConfidence: 0.4,
          minHandPresenceConfidence: 0.4,
          minTrackingConfidence: 0.4,
          baseOptions: { modelAssetPath, delegate: 'CPU' }
        });
        if (!alive) return;
        setStatus('识别已就绪 · 手掌对准镜头试试');

        const classify = (lm: any[]) => {
          // Compare each fingertip with its own knuckle, not the wrist.
          // This is less sensitive to hand size and camera distance on Android.
          const mcp = [5, 9, 13, 17], pip = [6, 10, 14, 18], tip = [8, 12, 16, 20];
          const extended = tip.map((t, i) => {
            const base = lm[mcp[i]], joint = lm[pip[i]], end = lm[t];
            const tipDistance = Math.hypot(end.x - base.x, end.y - base.y);
            const jointDistance = Math.hypot(joint.x - base.x, joint.y - base.y);
            return tipDistance > jointDistance * 1.18;
          });
          const palm = Math.max(Math.hypot(lm[5].x - lm[17].x, lm[5].y - lm[17].y), 0.001);
          const pinch = Math.hypot(lm[4].x - lm[8].x, lm[4].y - lm[8].y) / palm;
          if (pinch < 0.38 && extended[1] && extended[2] && extended[3]) return 'ok';
          const count = extended.filter(Boolean).length;
          if (count >= 3) return 'open';
          if (count <= 1) return 'fist';
          return 'neutral';
        };

        let noGestureFrames = 0;
        let lastDiagnosticAt = 0;
        const detect = (now: number) => {
          if (!alive || !video.current || !handRef.current) return;
          raf = requestAnimationFrame(detect);
          if (now - lastFrame < 90 || video.current.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return;
          lastFrame = now;
          try {
            const result = handRef.current.detectForVideo(video.current, now);
            const hands = result.landmarks ?? [];
            let gesture = '';
            if (hands.length >= 2) {
              const first = classify(hands[0]), second = classify(hands[1]);
              const distance = Math.hypot(hands[0][9].x - hands[1][9].x, hands[0][9].y - hands[1][9].y);
              if (first === 'open' && second === 'open' && distance > 0.25) gesture = 'doubleOpen';
              else if (first === 'open' || second === 'open') gesture = 'open';
              else if (first === 'fist' || second === 'fist') gesture = 'fist';
            } else if (hands.length === 1) {
              const detected = classify(hands[0]);
              if (detected !== 'neutral') gesture = detected;
            }

            if (!gesture) {
              candidate = '';
              candidateFrames = 0;
              noGestureFrames++;
              if (noGestureFrames >= 5) activeGesture = '';
              if (now - lastDiagnosticAt > 1400) {
                lastDiagnosticAt = now;
                setStatus(hands.length ? '已看到手掌 · 请明显地握拳或张开五指' : '摄像头正常 · 请把整只手放进画面中央');
              }
              return;
            }
            noGestureFrames = 0;
            if (gesture === candidate) candidateFrames++;
            else { candidate = gesture; candidateFrames = 1; }

            if (candidateFrames >= 3 && activeGesture !== gesture) {
              activeGesture = gesture;
              if (gesture === 'fist') {
                setMode('tree');
                setStatus('✊ 握拳 · 粒子聚合');
              } else if (gesture === 'open') {
                setMode('burst');
                setStatus('🖐 张掌 · 粒子散开');
              } else if (gesture === 'ok') {
                setTheme(value => (value + 1) % 3);
                setStatus('👌 OK · 切换主题');
              } else if (gesture === 'doubleOpen') {
                burstPulse.current = 1;
                setMode('burst');
                setStatus('✨ 双手张开 · 超级绽放');
                window.clearTimeout(burstTimer);
                burstTimer = window.setTimeout(() => {
                  if (alive) { setMode('tree'); setStatus('✨ 星光缓缓落下'); }
                }, 1800);
              }
            }
          } catch (error) {
            console.error('MediaPipe detectForVideo failed:', error);
            stopWithMessage('手势识别运行失败，请重新开启摄像头或使用系统浏览器');
          }
        };
        raf = requestAnimationFrame(detect);
      } catch (error) {
        console.error('Camera / hand model startup failed:', error);
        const message = error instanceof Error ? error.message : String(error);
        if (message.includes('NotAllowed') || message.includes('Permission')) {
          stopWithMessage('摄像头权限未开启，请在微信/系统设置中允许访问');
        } else if (message.includes('NotFound')) {
          stopWithMessage('没有检测到可用摄像头');
        } else {
          stopWithMessage('摄像头或手势模型加载失败，请检查网络后重试；也可用系统浏览器打开');
        }
      }
    };

    start();
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      window.clearTimeout(burstTimer);
      stream?.getTracks().forEach(track => track.stop());
      handRef.current?.close();
      handRef.current = null;
    };
  }, [camera]);

  return <main className="app"><div className="scene" ref={mount}/><div className="vignette"/><header className="top"><div className="brand">NOËL <span>✦</span></div><div className="year">A LITTLE CHRISTMAS MAGIC · 2026</div></header><section className="hero"><p className="eyebrow">LET THE MAGIC BEGIN</p><h1>Merry <em>Christmas</em></h1><p className="sub">愿每一束微光，都照亮心中的愿望</p></section><div className="hint"><span className="pulse"/> {status}</div><div className="controls"><button className={`action-main ${mode==='tree'?'active':''}`} onClick={()=>{setMode('tree');setStatus('✦ 粒子正在聚合成圣诞树');}}><b>✦</b><span>聚合</span></button><button className="action-main" onClick={fireworks}><b>✧</b><span>绽放</span></button></div><div className="utility-controls"><button className={snow?'active':''} onClick={()=>setSnow(v=>!v)} aria-label="切换飘雪"><b>❄</b><span>{snow?'飘雪开启':'飘雪关闭'}</span></button><button onClick={()=>setTheme(v=>(v+1)%3)} aria-label="切换主题"><b>◉</b><span>切换主题</span></button><button className={`camera-mini ${camera?'on':''}`} onClick={()=>setCamera(v=>!v)} aria-label="切换手势识别"><b>◎</b><span>{camera?'关闭手势':'开启手势'}</span></button></div><div className="bottom"><p>握拳聚合　·　张掌绽放　·　OK 切换主题</p></div><video ref={video} className="hidden-video" autoPlay playsInline muted/><div className="corner">MADE WITH ✦ FOR YOU</div></main>;
}
