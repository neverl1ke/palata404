import { AvatarEngine } from './female/runtime/engine.mjs';
import { config } from './config.mjs';
import { MOSIN_ID, drawMosin, loadMosin } from './mosin.mjs?v=455b0eafab46';
// Rifle and idle share the approved lower-body registration. Rifle arms and weapon are authored in place.
// The knife uses that same body and the complete shared weapon artwork.
// One breathing surface keeps the chest, both grips and rifle together. The previous
// IK arm motion must not be applied to this newly authored, already posed artwork.
const WIDTH = 1200, HEIGHT = 1672;
export const approvedPose = Object.freeze({
    cycleMs: 4000,
    rifleScale: 0.428,
    primaryHand: [442, 565],
    supportHand: [742.1903106342786, 649.0776064477784],
    rifleMatrix: [0.391005702400108, 0.1740647600480872,
        -0.1740647600480872, 0.391005702400108,
        323.7543862639869, 278.1131497747002],
});
const smooth = x => {x = Math.max(0, Math.min(1, x)); return x*x*(3-2*x)};
export function breathAt(time, {amplitude=1,cycleMs=approvedPose.cycleMs}={}) {
    const phase = (time % cycleMs) / cycleMs * Math.PI * 2;
    const value = Math.sin(phase + 0.08 * Math.sin(2 * phase));
    return Math.abs(value) < 1e-10 ? 0 : value * amplitude;
}
export function breathingPoint([x,y], breath) {
    // Head and lower legs stay registered to the cosmetic/clothing coordinate frame.
    // All visible rifle pixels and both hands lie inside the constant-motion region.
    const weight = smooth((y-275)/65) * (1-smooth((y-760)/160));
    return [x + 0.2*breath*weight, y - 1.6*breath*weight];
}
function load(name) {
    return new Promise((resolve,reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error(`Approved female pose unavailable: ${name}`));
        image.src = new URL(`./female/Approved20261103/${name}`, import.meta.url).href;
    });
}
export class BreathingSurface {
    constructor() {
        this.canvas = document.createElement('canvas');
        this.canvas.width = WIDTH; this.canvas.height = HEIGHT;
        const gl = this.gl = this.canvas.getContext('webgl', {
            alpha:true, premultipliedAlpha:true, antialias:false, preserveDrawingBuffer:true,
        });
        if (!gl) throw new Error('WebGL is required for the approved breathing surface');
        const shader = (kind, source) => {
            const s=gl.createShader(kind); gl.shaderSource(s,source); gl.compileShader(s);
            if (!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
            return s;
        };
        const program=gl.createProgram();
        gl.attachShader(program,shader(gl.VERTEX_SHADER,`
            attribute vec2 position; attribute vec2 uv; varying vec2 textureUV;
            void main(){textureUV=uv;gl_Position=vec4(position.x/1200.0*2.0-1.0,
                1.0-position.y/1672.0*2.0,0,1);}`));
        gl.attachShader(program,shader(gl.FRAGMENT_SHADER,`
            precision highp float; uniform sampler2D image; varying vec2 textureUV;
            void main(){gl_FragColor=texture2D(image,textureUV);}`));
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
        gl.useProgram(program); gl.viewport(0,0,WIDTH,HEIGHT); gl.disable(gl.BLEND);
        this.position=gl.getAttribLocation(program,'position');this.uv=gl.getAttribLocation(program,'uv');
        this.buffer=gl.createBuffer();this.textures=new WeakMap();
        this.rows=[0,275];
        for(let y=283;y<920;y+=8)this.rows.push(y);
        this.rows.push(340,760,920,HEIGHT);this.rows=[...new Set(this.rows)].sort((a,b)=>a-b);
    }
    texture(image) {
        if(this.textures.has(image))return this.textures.get(image);
        const gl=this.gl,t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
        this.textures.set(image,t);return t;
    }
    draw(image,breath) {
        const vertices=[];
        const vertex=(x,y)=>{const p=breathingPoint([x,y],breath);vertices.push(...p,x/WIDTH,y/HEIGHT)};
        for(let i=0;i<this.rows.length-1;i++) {
            const y=this.rows[i],next=this.rows[i+1];
            vertex(0,y);vertex(WIDTH,y);vertex(WIDTH,next);
            vertex(0,y);vertex(WIDTH,next);vertex(0,next);
        }
        const gl=this.gl;gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
        gl.bindTexture(gl.TEXTURE_2D,this.texture(image));gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);
        gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.DYNAMIC_DRAW);
        gl.enableVertexAttribArray(this.position);gl.vertexAttribPointer(this.position,2,gl.FLOAT,false,16,0);
        gl.enableVertexAttribArray(this.uv);gl.vertexAttribPointer(this.uv,2,gl.FLOAT,false,16,8);
        gl.drawArrays(gl.TRIANGLES,0,vertices.length/4);return this.canvas;
    }
    dispose(){this.gl.getExtension('WEBGL_lose_context')?.loseContext()}
}
function rifleCanvas() {
    const canvas = document.createElement('canvas');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    return canvas;
}

async function restoreFemaleRiflePose(armed, donor) {
    const { trial } = await config('male');
    const oldRifle = new Image();
    oldRifle.src = trial.weapon;
    await oldRifle.decode();

    const canvas = rifleCanvas();
    const context = canvas.getContext('2d');
    context.setTransform(...approvedPose.rifleMatrix);
    context.drawImage(oldRifle, 0, 0);
    context.resetTransform();
    const coverage = context.getImageData(0, 0, WIDTH, HEIGHT).data;

    context.clearRect(0, 0, WIDTH, HEIGHT);
    context.drawImage(donor, 0, 0);
    const clean = context.getImageData(0, 0, WIDTH, HEIGHT).data;
    context.clearRect(0, 0, WIDTH, HEIGHT);
    context.drawImage(armed, 0, 0);
    const pose = context.getImageData(0, 0, WIDTH, HEIGHT);
    const row = WIDTH * 4;
    // The archival clean pose has different edge pixels at the hips and
    // feet. Keep the approved figure outside the old rifle's footprint.
    for (let i = row + 4; i < coverage.length - row - 4; i += 4) {
        const nearbyAlpha = Math.max(coverage[i + 3], coverage[i - 1], coverage[i + 7],
            coverage[i - row + 3], coverage[i + row + 3]);
        if (nearbyAlpha <= 1) continue;
        pose.data.set(clean.subarray(i, i + 4), i);
    }
    context.putImageData(pose, 0, 0);
    return canvas;
}

async function createMosinPose(armed) {
    const [donor, art] = await Promise.all([load('arms-no-weapon.png?v=3ce06d67ccbf'), loadMosin()]);
    const base = await restoreFemaleRiflePose(armed, donor);
    const weapon = rifleCanvas();
    const foreground = weapon.getContext('2d');
    drawMosin(foreground, art, approvedPose.primaryHand, approvedPose.supportHand);
    // These contours reveal the registered fingers over the new sprite.
    const fingers = new Path2D(
        'M406 521 C420 521 435 525 447 529 C472 535 501 545 522 557 '+
        'C532 561 534 570 528 574 C523 577 511 573 502 568 L468 556 '+
        'C479 564 484 571 476 579 C478 589 459 593 454 592 '+
        'C449 605 438 609 423 604 C403 601 380 585 369 574 '+
        'C378 560 386 545 395 533 Q401 526 406 521 Z '+
        'M676 649 C679 630 686 616 697 614 C701 608 707 606 714 611 '+
        'C718 602 724 599 731 605 C737 600 745 608 747 615 '+
        'C754 613 761 619 763 625 C776 620 788 627 783 638 '+
        'C782 645 773 649 766 649 C772 667 769 679 760 684 '+
        'C741 691 710 685 688 674 C680 668 676 659 676 649 Z'
    );
    foreground.clip(fingers);
    foreground.globalCompositeOperation = 'destination-out';
    foreground.drawImage(base, 0, 0);

    const body = rifleCanvas();
    const context = body.getContext('2d');
    context.drawImage(base, 0, 0);
    context.drawImage(weapon, 0, 0);
    return { body, weapon };
}

export async function createScene() {
    const armed=await load('arms-rifle.png?v=770decc62cdd');
    const neutral=await new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=()=>reject(new Error('Neutral female body unavailable'));i.src=new URL('../../base_female.png?v=e2930351',import.meta.url).href});
    const rest=document.createElement('canvas');rest.width=WIDTH;rest.height=HEIGHT;rest.getContext('2d').drawImage(neutral,0,0);
    let melee=null, mosin=null, selectedRifle=null;
    for(const image of [armed])if(image.width!==WIDTH||image.height!==HEIGHT)
        throw new Error('Approved female pose registration must be 1200 × 1672');
    const canvas=document.createElement('canvas');canvas.width=WIDTH;canvas.height=HEIGHT;
    const ctx=canvas.getContext('2d'),surface=new BreathingSurface();
    return {canvas,width:WIDTH,approvedPose,
        get mosinForeground() { return mosin?.weapon; },
        async equipWeaponItem(id) {
            selectedRifle = id;
            if (id === MOSIN_ID) {
                mosin ??= await createMosinPose(armed);
                return;
            }
            if (id !== 'gear-knife' || melee) return;
            // Restore the authored closed hand, wrist and front-finger layers.
            // The archived rest of the rig stays transparent: only this arm
            // and the shared knife are rendered onto the unchanged current base.
            const [{resources:archived},{resources:shared}]=await Promise.all([config('female'),config('male')]);
            const resources=structuredClone(archived);
            const restored=name=>new URL('./female/RestoredMelee20261105/'+name,import.meta.url).href;
            const overrides={
                'assets/female/knife-edge-cleanup/melee-right-arm.png':'arm.png',
                'assets/female/knife-edge-cleanup/melee-right-complete.png':'complete.png',
                'assets/female/knife-grip-arm/melee-right-front.png':'front.png',
            };
            for(const [key,name] of Object.entries(overrides)) resources.images[key]=restored(name);
            const item=resources.json['equipment-weapons.json'].items.find(i=>i.id===id);
            resources.images[item.image]=shared.images[item.image];
            const output=document.createElement('canvas');output.width=941;output.height=HEIGHT;
            const rig=await AvatarEngine.create(output,{gender:'female',resources,nativeResolution:true,transitionMs:0,background:'transparent'});
            rig.pause();await rig.equipWeaponItem(id);rig.time=0;rig.render();
            const mask=await new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=reject;i.src=restored('original-arm-mask.png')});
            melee=document.createElement('canvas');melee.width=WIDTH;melee.height=HEIGHT;
            const m=melee.getContext('2d');m.drawImage(rest,0,0);
            // Preserve the narrow chest edge where the old arm mask extends
            // beyond the replacement upper arm. Keep the natural arm gap lower down.
            const armRemoval=document.createElement('canvas');
            armRemoval.width=941;armRemoval.height=HEIGHT;
            const removal=armRemoval.getContext('2d');
            removal.drawImage(mask,0,0);
            removal.globalCompositeOperation='destination-out';
            removal.fill(new Path2D(
                'M348 407 C344 415 341 425 340 436 '+
                'C339.5 449 341 463 342.8 474 C344.5 482 349 487 353 492 '+
                'L365 492 L365 407 Z'
            ));
            m.globalCompositeOperation='destination-out';m.drawImage(armRemoval,0,0);
            m.globalCompositeOperation='source-over';m.drawImage(output,0,0);
            rig.destroy();
        },
        render(time,weapon=true,motion={}) {
            const pose=typeof weapon==='string'?weapon:weapon?'rifle':'idle';
            const rifle=selectedRifle===MOSIN_ID?mosin?.body:armed;
            const image=pose==='rifle'&&rifle?rifle:pose==='melee'&&melee?melee:rest,breath=breathAt(time,motion);
            ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,WIDTH,HEIGHT);
            // Rest frames go straight from the approved PNG, avoiding a resampling pass.
            ctx.drawImage(breath===0?image:surface.draw(image,breath),0,0);return canvas;
        },
        dispose(){surface.dispose()},
    };
}
