import { BreathingSurface, breathAt } from './female-scene.mjs?v=981b43057d01';
import { AvatarEngine } from './male/runtime/engine.mjs';
import { correctiveMatrices, correctiveVertices } from './male/runtime/pose-art.mjs';
import { pinnedTorsoPoint } from './male/runtime/torso-space.mjs';
import { config } from './config.mjs';
import { MOSIN_ID, drawMosin, loadMosin } from './mosin.mjs?v=455b0eafab46';
export async function createScene(canvas) {
const {resources,trial}=await config('male');
const W=941,H=1672;
const e=await AvatarEngine.create(canvas,{gender:'male',resources,transitionMs:0,nativeResolution:true});e.pause();await e.equipWeaponItem('gear-aks');e.setOptions({breathing:true,cycleMs:4000,amplitude:1,weaponSwayPx:2,weaponPreviewScale:1});e.time=0;const bindFrame=structuredClone(e.compute());e.options.nativeStageWidth=1100;const cx=e.compositeCtx;
const imgs={};async function img(s){let i=new Image();i.src=s;await i.decode();return i}
for(const stage of ['Before','After']){imgs[stage]={};for(const side of ['torso','right','left'])imgs[stage][side]=await img(trial.stageImages[stage][side])}
imgs.static={Before:await img(trial.static.Before),After:await img(trial.static.After)};imgs.weapon=await img(trial.weapon);imgs.beforeFront={};for(const s of ['right','left']){let raw=await img(trial.beforeFrontMasks[s]);let c=document.createElement('canvas');c.width=W;c.height=H;let x=c.getContext('2d');x.drawImage(raw,0,0);let a=x.getImageData(0,0,W,H);for(let i=0;i<a.data.length;i+=4){let v=a.data[i];a.data[i]=255;a.data[i+1]=255;a.data[i+2]=255;a.data[i+3]=v>=240?255:v}x.putImageData(a,0,0);imgs.beforeFront[s]=c}imgs.front={};for(const s of ['right','left']){let raw=await img(trial.frontMasks[s]);let c=document.createElement('canvas');c.width=W;c.height=H;let c2=c.getContext('2d');c2.drawImage(raw,0,0);let a=c2.getImageData(0,0,W,H);for(let i=0;i<a.data.length;i+=4){let v=a.data[i];a.data[i]=255;a.data[i+1]=255;a.data[i+2]=255;a.data[i+3]=v>=240?255:v}c2.putImageData(a,0,0);imgs.front[s]=c}
imgs.foreSkin={};for(const side of ['right','left']){let mask=await img(trial.fingerSelectionMasks[side]),c=document.createElement('canvas');c.width=W;c.height=H;let x=c.getContext('2d');x.drawImage(mask,0,0);let pixels=x.getImageData(0,0,W,H);for(let i=0;i<pixels.data.length;i+=4){pixels.data[i+3]=pixels.data[i];pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=255}x.putImageData(pixels,0,0);let skin=document.createElement('canvas');skin.width=W;skin.height=H;let sc=skin.getContext('2d');sc.drawImage(imgs.After[side],0,0);sc.globalCompositeOperation='destination-in';sc.drawImage(c,0,0);sc.globalCompositeOperation='source-over';imgs.foreSkin[side]=skin}
imgs.renderRoot=await img(trial.renderRoot);imgs.renderArms={right:await img(trial.renderArms.right),left:await img(trial.renderArms.left)};
class Raster{constructor(){this.canvas=document.createElement('canvas');this.canvas.width=W;this.canvas.height=H;this.gl=this.canvas.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false,preserveDrawingBuffer:true});if(!this.gl)throw Error('WebGL is required for single-pass alpha; no lossy fallback');let g=this.gl;const shader=(type,s)=>{let q=g.createShader(type);g.shaderSource(q,s);g.compileShader(q);if(!g.getShaderParameter(q,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(q));return q};let p=g.createProgram();g.attachShader(p,shader(g.VERTEX_SHADER,'attribute vec2 p;attribute vec2 uv;varying vec2 v;void main(){v=uv;gl_Position=vec4(p.x/941.0*2.0-1.0,1.0-p.y/1672.0*2.0,0,1);}'));g.attachShader(p,shader(g.FRAGMENT_SHADER,'precision highp float;uniform sampler2D tex;varying vec2 v;void main(){gl_FragColor=texture2D(tex,v);}'));g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error('shader link');g.useProgram(p);this.p=g.getAttribLocation(p,'p');this.uv=g.getAttribLocation(p,'uv');this.buf=g.createBuffer();this.textures=new WeakMap();g.viewport(0,0,W,H);g.disable(g.BLEND)}texture(im){let g=this.gl;if(this.textures.has(im))return this.textures.get(im);let t=g.createTexture();g.bindTexture(g.TEXTURE_2D,t);g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,im);this.textures.set(im,t);return t}draw(im,mesh,nv){let g=this.gl;g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT);g.bindTexture(g.TEXTURE_2D,this.texture(im));let v=[];for(let tri of mesh.triangles)for(let i of tri)v.push(nv[i][0],nv[i][1],mesh.vertices[i][0]/W,mesh.vertices[i][1]/H);g.bindBuffer(g.ARRAY_BUFFER,this.buf);g.bufferData(g.ARRAY_BUFFER,new Float32Array(v),g.DYNAMIC_DRAW);g.enableVertexAttribArray(this.p);g.vertexAttribPointer(this.p,2,g.FLOAT,false,16,0);g.enableVertexAttribArray(this.uv);g.vertexAttribPointer(this.uv,2,g.FLOAT,false,16,8);g.drawArrays(g.TRIANGLES,0,v.length/4);return this.canvas}}
const raster=new Raster(),weaponCanvas=document.createElement('canvas');weaponCanvas.width=1100;weaponCanvas.height=H;const wx=weaponCanvas.getContext('2d');
const meshes=trial.meshes;const artMeshes=(stage)=>Object.fromEntries(Object.entries(meshes).map(([s,m])=>[s,{...m,vertices:stage==='After'?m.afterVertices:m.vertices}]));
const meshSets={Before:artMeshes('Before'),After:artMeshes('After')};const bind={right:{...bindFrame.arms.right,torso:bindFrame.transforms.torso},left:{...bindFrame.arms.left,torso:bindFrame.transforms.torso}};

function mul6(a,b){return[a[0]*b[0]+a[2]*b[1],a[1]*b[0]+a[3]*b[1],a[0]*b[2]+a[2]*b[3],a[1]*b[2]+a[3]*b[3],a[0]*b[4]+a[2]*b[5]+a[4],a[1]*b[4]+a[3]*b[5]+a[5]]}
function rigidSegment(a,b,A,B){let q=Math.atan2(B[1]-A[1],B[0]-A[0])-Math.atan2(b[1]-a[1],b[0]-a[0]),c=Math.cos(q),s=Math.sin(q);return[c,s,-s,c,A[0]-c*a[0]+s*a[1],A[1]-s*a[0]-c*a[1]]}
let supportRetargetLatest;
function retargetSupport(frame,out){let mesh=meshSets.After.left,k=Math.max(0,Math.min(1,(e.options.nativeWeaponScale-1.07)/.03)),maps=trial.supportRetarget,p107=maps.positions['1.07'],p110=maps.positions['1.1'],base=out.left,wp=weaponState(frame,out,'After',e.options.nativeWeaponScale),angle=wp.angle-29*Math.PI/180,c=Math.cos(angle),sn=Math.sin(angle),contact=[1195.284943676999, 350.18019341846446],goal=[wp.matrix[0]*contact[0]+wp.matrix[2]*contact[1]+wp.matrix[4],wp.matrix[1]*contact[0]+wp.matrix[3]*contact[1]+wp.matrix[5]],staticGoal=[maps.stats['1.07'].goal[0]*(1-k)+maps.stats['1.1'].goal[0]*k,maps.stats['1.07'].goal[1]*(1-k)+maps.stats['1.1'].goal[1]*k];out.left=mesh.vertices.map(([x,y],i)=>{let q=[p107[i][0]*(1-k)+p110[i][0]*k,p107[i][1]*(1-k)+p110[i][1]*k],w=maps.motion_weights[i],hand=[c*(q[0]-staticGoal[0])-sn*(q[1]-staticGoal[1])+goal[0],sn*(q[0]-staticGoal[0])+c*(q[1]-staticGoal[1])+goal[1]];return[q[0]+(1-w)*(base[i][0]-x)+w*(hand[0]-q[0]),q[1]+(1-w)*(base[i][1]-y)+w*(hand[1]-q[1])]});let actual=pointOn(mesh,out.left,[752,714]);supportRetargetLatest={goal,actual,gripError:Math.hypot(actual[0]-goal[0],actual[1]-goal[1]),method:'ARAP with rigid hand and pinned shoulder',scale:e.options.nativeWeaponScale};return out}

function vertices(frame,stage){let out={};for(let side of ['right','left']){let mesh=meshSets[stage][side];out[side]=correctiveVertices(mesh,correctiveMatrices(bind[side],frame.arms[side],frame.transforms.torso));if(stage==='After')out[side]=out[side].map((p,i)=>{let [x,y,s]=mesh.vertices[i],base=pinnedTorsoPoint(frame.transforms.torso,[x,y]),w=(1-trial.armStaticWeights[side][i])*(1-s);return[p[0]+(x-base[0])*w,p[1]+(y-base[1])*w]})}if(stage==='After'){
 // The biceps follows its rigid upper-arm bone, with a smooth shoulder/elbow transition.
 // It receives no chest expansion. The wrist, hand, and weapon anchor remain unchanged.
 let m=correctiveMatrices(bind.right,frame.arms.right,frame.transforms.torso).upper;
 let smooth01=v=>{v=Math.max(0,Math.min(1,v));return v*v*(3-2*v)};
 out.right=out.right.map((p,i)=>{let [x,y]=meshSets.After.right.vertices[i],w=smooth01((y-376)/44)*(1-smooth01((y-488)/64)),q=[m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]];return[p[0]+w*(q[0]-p[0]),p[1]+w*(q[1]-p[1])]});
}out.torso=meshSets[stage].torso.vertices.map(([x,y],i)=>{let base=pinnedTorsoPoint(frame.transforms.torso,[x,y]),sw=trial.torsoStaticWeights[i],d=trial.torsoDetail,dx=x-d.center[0],dy=y-d.center[1],support=Math.max(0,1-(dx/d.radius[0])**2-(dy/d.radius[1])**2)**2,w=trial.torsoDetailWeights[i],mx=dx*d.horizontal*frame.breath*support*w,my=dy*d.vertical*frame.breath*support*w,m=frame.transforms.torso;return[x+(base[0]-x)*sw+m[0]*mx+m[2]*my,y+(base[1]-y)*sw+m[1]*mx+m[3]*my]});if(stage==='After')retargetSupport(frame,out);return out}
const probeCache=new WeakMap();function pointOn(mesh,nv,p){let cache=probeCache.get(mesh);if(!cache){cache=new Map();probeCache.set(mesh,cache)}let key=p.join(',');if(cache.has(key)){let q=cache.get(key);return[0,1].map(k=>q.u*nv[q.t[0]][k]+q.v*nv[q.t[1]][k]+q.w*nv[q.t[2]][k])}let [x,y]=p;for(let t of mesh.triangles){let [a,b,c]=t.map(i=>mesh.vertices[i]);let den=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);let u=((b[1]-c[1])*(x-c[0])+(c[0]-b[0])*(y-c[1]))/den,v=((c[1]-a[1])*(x-c[0])+(a[0]-c[0])*(y-c[1]))/den,w=1-u-v;if(Math.min(u,v,w)>=-1e-8){cache.set(key,{t,u,v,w});return[0,1].map(k=>u*nv[t[0]][k]+v*nv[t[1]][k]+w*nv[t[2]][k])}}throw Error('probe outside actual mesh '+p)}
const primaryUV=[458,605],supportUV=[752,700],dx=supportUV[0]-primaryUV[0],dy=supportUV[1]-primaryUV[1],physicalScale=.4,gripSource=[525,500],supportSourceY=380,supportSourceX=525+Math.sqrt((Math.hypot(dx,dy)/physicalScale)**2-120**2),baseAngle=Math.atan2(dy,dx)-Math.atan2(-120,supportSourceX-525);
function weaponState(frame,nv,stage,scale){let baseline=stage==='Before',profiles=[{"scale":1,"angle":0.5061454830783556,"primary":[454,599],"support":[752,714]},{"scale":1.07,"angle":0.5061454830783556,"primary":[454,599],"support":[752,714]},{"scale":1.1,"angle":0.5061454830783556,"primary":[454,599],"support":[752,714]}],profile=profiles.reduce((best,p)=>Math.abs(p.scale-scale)<Math.abs(best.scale-scale)?p:best,profiles[0]),uv=baseline?trial.landmarks.right.grip:profile.primary,suv=baseline?trial.landmarks.left.grip:profile.support,primary=pointOn(meshSets[stage].right,nv.right,uv),support=pointOn(meshSets[stage].left,nv.left,suv);let delta=correctiveMatrices(bind.right,frame.arms.right,frame.transforms.torso).hand,ang=(baseline?.49721704604198713:profile.angle)+Math.atan2(delta[1],delta[0]),s=physicalScale*scale,a=Math.cos(ang)*s,b=Math.sin(ang)*s,c=-b,d=a,tx=primary[0]-a*525-c*500,ty=primary[1]-b*525-d*500;let q=[support[0]-tx,support[1]-ty],det=a*d-b*c,source=[(d*q[0]-c*q[1])/det,(-b*q[0]+a*q[1])/det],clamped=[Math.max(980,Math.min(1295,source[0])),Math.max(320,Math.min(410,source[1]))],close=[a*clamped[0]+c*clamped[1]+tx,b*clamped[0]+d*clamped[1]+ty];return{matrix:[a,b,c,d,tx,ty],primary,support,supportSource:source,supportClosestSource:clamped,supportGap:Math.hypot(close[0]-support[0],close[1]-support[1]),primaryError:Math.hypot(a*525+c*500+tx-primary[0],b*525+d*500+ty-primary[1]),physicalScale:s,angle:ang,foreEndBoundsSource:[980,320,1295,410],placementProfile:baseline?'v3 baseline':{scale:profile.scale,angleDegrees:profile.angle*180/Math.PI,primaryNativeUV:uv,supportNativeUV:suv}}}
let state={time:0,stage:'After',scale:1.07,weapon:true,breath:true,amplitude:1,weaponSwayPx:2,cycleMs:4000,playbackRate:1,background:'#f8f5ed',play:true},latest;
let mosin = null;
let mosinPrimaryGrip;
function primaryGripForMosin() {
    if (!mosinPrimaryGrip) {
        mosinPrimaryGrip=document.createElement('canvas');
        mosinPrimaryGrip.width=W;
        mosinPrimaryGrip.height=H;
        const skin=mosinPrimaryGrip.getContext('2d');
        // The stepped AK finger selection meets the lower Mosin stock across
        // the wrist. Keep the original skin and use one continuous boundary.
        skin.clip(new Path2D('M430 551 C429 570 418 586 406 600 C396 611 393 625 395 643 L395 681 H550 V530 H430 Z'));
        skin.drawImage(imgs.After.right,0,0);
    }
    return mosinPrimaryGrip;
}
function nativeRender(frame) {
    state.scale=e.options.nativeWeaponScale;
    const positions=vertices(frame,state.stage);
    const meshes=meshSets[state.stage];
    const weapon=weaponState(frame,positions,state.stage,state.scale);
    const after=state.stage==='After';
    cx.clearRect(0,0,1100,H);
    cx.drawImage(imgs.static[state.stage],0,0);
    for(const side of ['torso','right','left']) {
        const image=after?(side==='torso'?imgs.renderRoot:imgs.renderArms[side]):imgs.Before[side];
        cx.drawImage(raster.draw(image,meshes[side],positions[side]),0,0);
    }
    if(e.visible.get('weapon')!==false) {
        wx.clearRect(0,0,1100,H);
        if(mosin) {
            drawMosin(wx,mosin,weapon.primary,supportRetargetLatest.goal);
        } else {
            wx.save();
            wx.transform(...weapon.matrix);
            wx.drawImage(imgs.weapon,0,0);
            wx.restore();
        }
        wx.globalCompositeOperation=after?'source-atop':'destination-out';
        const hands=after?imgs.foreSkin:imgs.beforeFront;
        for(const side of ['right','left']) {
            const skin=mosin&&after&&side==='right'?primaryGripForMosin():hands[side];
            wx.drawImage(raster.draw(skin,meshes[side],positions[side]),0,0);
        }
        wx.globalCompositeOperation='source-over';
        cx.drawImage(weaponCanvas,0,0);
    }
    latest={retarget:supportRetargetLatest,frame,weapon,vertices:positions,state:{...state}};
    return true;
}
e.options.nativeRifleProvider=nativeRender;
e.options.background='transparent';e.options.nativeWeaponScale=1.07;
const rest=document.createElement('canvas');rest.width=1200;rest.height=1672;rest.getContext('2d').drawImage(e.original,0,0);const neutralSurface=new BreathingSurface();
return {engine:e,canvas,width:1100,async equipWeaponItem(id){
    mosin=id===MOSIN_ID?await loadMosin():null;
    await e.equipWeaponItem(id===MOSIN_ID?'gear-aks':id);
},render(time,weapon=true,motion={}){const pose=typeof weapon==='string'?weapon:weapon?'rifle':'idle';if(e.pose!==pose)e.setPose(pose);if(pose==='idle'){const breath=breathAt(time,motion);canvas.width=1100;canvas.height=1672;canvas.getContext('2d').drawImage(breath===0?rest:neutralSurface.draw(rest,breath),0,0);return canvas}Object.assign(e.options,{amplitude:motion.amplitude??1,cycleMs:motion.cycleMs??4000});state.stage='After';state.time=time;e.time=time;e.visible.set('weapon',pose!=='idle');e.render();return canvas},dispose(){neutralSurface.dispose();e.destroy();raster.gl.getExtension('WEBGL_lose_context')?.loseContext()}};
}
