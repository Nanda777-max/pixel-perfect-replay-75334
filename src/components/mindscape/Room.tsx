import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { Environment, Lightformer, OrbitControls } from '@react-three/drei';
import { Color, Vector3 } from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { Button } from '@/components/ui/button';
import type { Section } from '@/content/room';
import { roomTexture, tokenColour } from './materials';
import { SceneLabel } from './SceneLabel';
import { OutdoorWindow } from './Outdoor';
import { Curtains } from './Curtains';
import { GlassSheet, PortraitFrame, PosterWall } from './RoomObjects';
import { frameImages } from '@/content/parse';
import { Ball, DeskAccessories, FootballPitch, NIGHT_SKY, RoomTiltInput, SceneLights, TiltingRoom, WallClock } from './RoomLife';
import { useRoomTilt } from '@/lib/room-tilt';
import { Armchair } from './furniture/Armchair';
import { Bookcase } from './furniture/Bookcase';
import { MemoryCabinet } from './furniture/Cabinet';
import { Desk } from './furniture/Desk';
import { DeskChair } from './furniture/DeskChair';
import { Easel } from './furniture/Easel';
import { GlobeTable } from './furniture/Globe';
import { WarmLamp } from './furniture/Lamp';
import { Laptop } from './furniture/Laptop';
import { Plants } from './furniture/Plants';
import { RecordPlayer } from './furniture/RecordPlayer';

type Vec=[number,number,number];
interface RoomProps{openDrawer:string|null;onDrawer:(id:string|null)=>void;onSelect:(id:Section,index?:number)=>void;reset:number;evening:boolean;lampOn:boolean;onLamp:()=>void;zoom:number;selected:Section|null}
const focusPoints:Partial<Record<Section,Vec>>={projects:[-1.2,1.5,-1.8],notebook:[-2,1.5,-1.5],education:[-1.02,2.8,-3.3],experience:[.41,2.9,-3.3],research:[2.16,2.8,-3.3],guestbook:[1,2.3,-3],books:[3,1.8,-2],music:[3.1,.9,.4],artwork:[-3,1.5,1],travel:[2.5,1.1,2.3],posters:[-4,2.6,.5],about:[-1.9,1.6,-2.5],balcony:[-3,1.6,-2]};
function Block({at,size,colour,rotation,texture}:{at:Vec;size:Vec;colour:string;rotation?:Vec;texture?:ReturnType<typeof roomTexture>}){return <mesh position={at} rotation={rotation??[0,0,0]} castShadow receiveShadow><boxGeometry args={size}/><meshStandardMaterial color={colour} map={texture??null} roughness={.85}/></mesh>;}
function ObjectGroup({id,at,children,onSelect,label}:{id:Section;at:Vec;children:React.ReactNode;onSelect:(id:Section)=>void;label:string}){const [hover,setHover]=useState(false);return <group position={at} onClick={e=>{e.stopPropagation();onSelect(id);}} onPointerOver={e=>{e.stopPropagation();setHover(true);document.body.style.cursor='pointer';}} onPointerOut={()=>{setHover(false);document.body.style.cursor='auto';}}>{children}{hover&&<SceneLabel position={[0,.5,0]}><div className="tooltip-label">{label}</div></SceneLabel>}</group>;}
function Hotspot({at,id,onSelect,label}:{at:Vec;id:Section;onSelect:(id:Section)=>void;label:string}){return <SceneLabel position={at}><Button className="scene-hotspot" aria-label={label} title={label} onClick={()=>onSelect(id)}>+</Button></SceneLabel>;}
// Pan and zoom stay inside the room, so the camera can't wander off and lose it.
const ROOM_MIN=new Vector3(-3.8,.2,-3.2),ROOM_MAX=new Vector3(3.8,3.2,3);
function CameraRig({reset,zoom,selected}:Pick<RoomProps,'reset'|'zoom'|'selected'>){const controls=useRef<OrbitControlsImpl>(null);const {camera,size}=useThree();const tween=useRef<{target:Vector3;position:Vector3}|null>(null);
 // Phones in portrait: aim a little higher so the room sits below the welcome card.
 const portraitPhone=size.width<640&&size.height>size.width;const mobile=size.width<640;
 // Short landscape screens: shift the room right, clear of the welcome card on the left.
 const shortLandscape=size.height<520&&size.width>size.height;
 const home=useMemo(()=>new Vector3(shortLandscape?-1.4:0,portraitPhone?3.3:1.2,-.4),[portraitPhone,shortLandscape]);
 // Fit the whole room to the screen's width: a narrow, tall screen needs the camera further back.
 const aspect=size.width/Math.max(size.height,1);
 const distance=Math.min(36,Math.max(16.9,6/(Math.tan(19*Math.PI/180)*aspect)));
 const initial=useMemo(()=>(mobile?new Vector3(12,11,15):new Vector3(10,8,11)).normalize().multiplyScalar(distance).add(home),[mobile,home,distance]);
 // The room opens in this position straight away, where the picture shown while loading was taken. Later changes glide.
 const placed=useRef(false);
 useEffect(()=>{if(!placed.current){placed.current=true;camera.position.copy(initial);controls.current?.target.copy(home);controls.current?.update();return;}tween.current={target:home.clone(),position:initial.clone()};},[reset,initial,home,camera]);
 useEffect(()=>{if(!controls.current)return;camera.position.sub(controls.current.target).multiplyScalar(zoom>0?.87:1.15).add(controls.current.target);controls.current.update();},[zoom,camera]);
 // Remember the view before focusing an object, and glide back to it when the view closes.
 const saved=useRef<{position:Vector3;target:Vector3}|null>(null);
 useEffect(()=>{const c=controls.current;if(!selected){if(saved.current){tween.current={position:saved.current.position.clone(),target:saved.current.target.clone()};saved.current=null;}return;}
  if(!saved.current&&c)saved.current={position:camera.position.clone(),target:c.target.clone()};
  const point=focusPoints[selected];if(!point)return;const target=new Vector3(...point);const direction=camera.position.clone().sub(target).normalize();tween.current={target,position:target.clone().add(direction.multiplyScalar(7))};},[selected,camera]);
 useFrame((_,dt)=>{if(!controls.current||!tween.current)return;const {position,target}=tween.current;const a=1-Math.exp(-4*Math.min(dt,.05));camera.position.lerp(position,a);controls.current.target.lerp(target,a);controls.current.update();if(camera.position.distanceTo(position)<.03)tween.current=null;});
 const clamp=()=>{const c=controls.current;if(!c||tween.current)return;const t=c.target;const before=t.clone();t.clamp(ROOM_MIN,ROOM_MAX);if(!before.equals(t))camera.position.add(t.clone().sub(before));};
 return <OrbitControls ref={controls} makeDefault target={home.toArray()} enablePan screenSpacePanning zoomToCursor panSpeed={.8} minDistance={4} maxDistance={Math.max(26,distance+4)} minPolarAngle={.35} maxPolarAngle={1.35} minAzimuthAngle={-.9} maxAzimuthAngle={1.35} enableDamping dampingFactor={.08} onStart={()=>{tween.current=null;}} onChange={clamp}/>;
}
// The room needs about 30 graphics programs. Drawing straight away would build them one at a time and freeze the page,
// so the card builds them all side by side first, and the first frame is drawn once they are ready.
// The Canvas must ask for "percentage" shadows: three swaps plain `shadows` (soft) for them at the first frame, which would
// throw every program away and build it again.
function WarmUp({done}:{done:()=>void}){const {gl,scene,camera}=useThree();
 useEffect(()=>{let live=true;const finish=()=>{if(live){live=false;done();}};const limit=setTimeout(finish,5000);gl.debug.checkShaderErrors=import.meta.env.DEV;gl.compileAsync(scene,camera).then(finish,finish);return()=>{live=false;clearTimeout(limit);};},[gl,scene,camera,done]);
 return null;}
function Scene(props:RoomProps&{ready:()=>void;warm:()=>void;reduced:boolean}){const {onSelect,evening,lampOn,onLamp,reduced}=props;const [colours]=useState(()=>Object.fromEntries(['wood','wood-light','room-wall','sage','rose','butter','ink','paper','scene-background'].map(k=>[k,new Color(tokenColour(k))])));const c=(k:string)=>colours[k]?.getStyle()??'white';const textures=useMemo(()=>({wood:roomTexture('wood'),paper:roomTexture('paper'),rug:roomTexture('rug')}),[]);const ready=useRef(false);const tilting=useRoomTilt();
 useFrame(()=>{if(!ready.current){ready.current=true;requestAnimationFrame(props.ready);}});
 return <><color attach="background" args={[evening?NIGHT_SKY:c('scene-background')]}/><SceneLights evening={evening} gallery={props.selected==='artwork'} colours={{paper:c('paper'),sage:c('sage')}}/><Environment resolution={64}><Lightformer position={[0,5,0]} scale={[10,10,1]} intensity={2}/><Lightformer position={[-5,2,0]} rotation-y={Math.PI/2} scale={[10,5,1]} intensity={1} color={c('sage')}/></Environment>
 {/* Everything physical sits inside the tilting room: tipping it changes the ball's gravity. */}
 <TiltingRoom reduced={reduced}>
 <Block at={[0,-.2,0]} size={[8.6,.35,7]} colour={c('wood')} texture={textures.wood}/><Block at={[0,-.01,0]} size={[8.4,.05,6.8]} colour={c('wood-light')} texture={textures.wood}/>
 {/* Open-front dollhouse architecture; true 3D objects remain explorable. */}
 <Block at={[1.3,1.85,-3.5]} size={[6,3.8,.16]} colour={c('room-wall')} texture={textures.paper}/><Block at={[-4.3,1.85,1]} size={[.16,3.8,5]} colour={c('room-wall')} texture={textures.paper}/>
 <Block at={[0,.15,-3.38]} size={[8.4,.22,.12]} colour={c('wood')}/><Block at={[-4.16,.15,.1]} size={[.12,.22,6.5]} colour={c('wood')}/>
 {/* A wide, glazed monsoon opening. */}
 <Block at={[-3.15,3.7,-3.5]} size={[2.3,.2,.25]} colour={c('wood')}/><Block at={[-3.15,.5,-3.5]} size={[2.3,.18,.35]} colour={c('wood')}/>{[-4.2,-3.15,-2.1].map(x=><Block key={x} at={[x,2.1,-3.5]} size={[.09,3.2,.2]} colour={c('wood')}/>)}<Block at={[-3.15,2,-3.5]} size={[2.3,.08,.15]} colour={c('wood')}/>
 <OutdoorWindow evening={evening} reduced={reduced} position={[-3.15,2.1,-3.52]} size={[2.12,3.12]}/><Curtains left={-4.22} right={-2.08} top={3.82} bottom={.6} z={-3.2} reduced={reduced}/>
 <Block at={[0,.04,.7]} size={[3.5,.035,2.45]} colour={c('sage')} texture={textures.rug}/><FootballPitch colour={c('paper')}/>
 <Suspense fallback={null}>
 <Desk openDrawer={props.openDrawer} onDrawer={props.onDrawer} onSelect={onSelect} reduced={reduced}/><DeskAccessories/><Laptop position={[-1.15,1.386,-2.2]} rotation={.16} onSelect={onSelect}/><WarmLamp position={[-2.6,1.38,-2.35]} on={lampOn} onToggle={onLamp} reduced={reduced}/><PortraitFrame position={[-1.98,1.385,-2.66]} rotation={.3} onSelect={onSelect}/>
 <Bookcase onSelect={onSelect} reduced={reduced}/><DeskChair reduced={reduced}/>
 <Armchair/>
 </Suspense>
 <ObjectGroup at={[-2.05,1.398,-1.93]} id="notebook" onSelect={onSelect} label="Notes to myself"><Block at={[0,0,0]} size={[.65,.025,.42]} colour={c('paper')} rotation={[0,-.17,0]} texture={textures.paper}/><Block at={[0,.02,0]} size={[.01,.008,.42]} colour={c('wood')}/></ObjectGroup>
 {/* Education, journey and research: sheets of glass, not official certificates. */}
 <GlassSheet id="education" position={[-1.02,2.86,-3.42]} label="My education — Monash University" photo={frameImages.education} onSelect={onSelect}/>
 <GlassSheet id="experience" position={[.41,2.96,-3.42]} label="My journey — education, experience and milestones." photo={frameImages.experience} onSelect={onSelect}/>
 <GlassSheet id="research" position={[2.16,2.86,-3.42]} label="Research — IEEE Xplore publication, WAMS 2024." photo={frameImages.research} onSelect={onSelect}/>
 <ObjectGroup at={[1,1.72,-3.33]} id="guestbook" onSelect={onSelect} label="Leave a little hello"><Block at={[0,0,0]} size={[1.4,1,.09]} colour={c('wood')}/><Block at={[0,0,.05]} size={[1.28,.88,.02]} colour={c('wood-light')} texture={textures.wood}/>{Array.from({length:6},(_,i)=><group key={i} position={[-.41+(i%3)*.4,.22-Math.floor(i/3)*.4,.08]} rotation={[0,0,(i%2?1:-1)*.08]}><Block at={[0,0,0]} size={[.31,.31,.012]} colour={c(i%3===0?'sage':i%3===1?'butter':'rose')}/><mesh position={[0,.13,.025]}><sphereGeometry args={[.02,8,8]}/><meshStandardMaterial color={c('ink')}/></mesh></group>)}</ObjectGroup>
 <Easel onSelect={onSelect}/>
 <PosterWall position={[-4.215,2.53,.5]} onSelect={onSelect}/>
 <RecordPlayer onSelect={onSelect} reduced={reduced}/>
 <GlobeTable onSelect={onSelect} reduced={reduced}/>
 <Hotspot at={[-1.15,2.15,-2.1]} id="projects" onSelect={onSelect} label="Explore my projects"/><Hotspot at={[1,2.35,-3.2]} id="guestbook" onSelect={onSelect} label="Leave a note"/><Hotspot at={[3.2,2.7,-2.3]} id="books" onSelect={onSelect} label="On my bookshelf"/><Hotspot at={[-3.4,2.2,.6]} id="artwork" onSelect={onSelect} label="Explore artwork"/><Hotspot at={[3.15,1.35,.45]} id="music" onSelect={onSelect} label="Browse music"/><Hotspot at={[-3.2,2.9,-3.25]} id="balcony" onSelect={onSelect} label="A little piece of home"/>
 <Plants reduced={reduced}/><MemoryCabinet openDrawer={props.openDrawer} onDrawer={props.onDrawer} reduced={reduced}/><WallClock position={[3.25,3.15,-3.38]} reduced={reduced}/><Suspense fallback={null}><Ball reduced={reduced}/></Suspense>
 </TiltingRoom>
 <RoomTiltInput on={tilting}/>
 <CameraRig reset={props.reset} zoom={props.zoom} selected={props.selected}/><WarmUp done={props.warm}/></>;
}
// Drift Desk and the bookcase draw their own 3D over the room, so the room rests once the camera has arrived.
const COVERED:(Section|null)[]=['projects','books'];
export default function Room(props:RoomProps){const [resting,setResting]=useState(false);const covered=COVERED.includes(props.selected);useEffect(()=>{if(!covered){setResting(false);return;}const t=setTimeout(()=>setResting(true),1300);return()=>clearTimeout(t);},[covered]);const [ready,setReady]=useState(false);const [warm,setWarm]=useState(false);const onWarm=useCallback(()=>setWarm(true),[]);const [reduced,setReduced]=useState(false);useEffect(()=>{setReduced(window.matchMedia('(prefers-reduced-motion: reduce)').matches);},[]);return <div className="scene-wrap" data-scene-ready={ready?'true':undefined}><Canvas frameloop={warm&&!resting?'always':'never'} shadows="percentage" dpr={[1,1.5]} camera={{position:[10,8,11],fov:38}} gl={{antialias:true}}><Scene {...props} reduced={reduced} ready={()=>setReady(true)} warm={onWarm}/></Canvas></div>;}