/* The combat state owns all timing, targets and outcomes. This module
   follows the mounted portrait and never writes to the battle or save. */
window.PalataBattleStage = (() => {
    'use strict';
    // Sole centres and contact widths in percent of the original PNG.
    const feet = {
        nurse: [[34,99.8,19],[61.3,98.8,19]],
        doctor: [[39,99.1,11],[60.6,99.2,10]],
        fixator: [[13.8,98.3,12],[68.8,98.3,12]],
        metronome: [[46.5,99.1,13]],
        duo: [[14.3,95.4,8],[33.8,95.4,8],[53.1,95.1,11]]
    };
    function layer(name) {
        const el = document.createElement('div');
        el.className = name;
        return el;
    }
    function mount(image, id) {
        if (!feet[id]) return;
        let figure = image.closest('.battle-figure');
        if (!figure) {
            figure = layer('battle-figure');
            image.before(figure);
        }
        figure.dataset.actor = id;
        figure.style.setProperty('--actor-silhouette','url("' + image.src + '")');
        const penumbra = layer('actor-penumbra');
        penumbra.append(layer('actor-cast'));
        const body = layer('actor-motion');
        body.append(image);
        figure.replaceChildren(penumbra);
        for (const [x,y,w] of feet[id]) {
            const contact = layer('actor-foot');
            contact.style.cssText = 'left:'+x+'%;top:'+y+'%;width:'+w+'%';
            figure.append(contact);
        }
        figure.append(body);
        return animate(image, figure, id);
    }

    // Soft keys in portrait coordinates (x, y, radius, colour) follow the
    // lit planes of the face, collar and hands. Bias each one towards the
    // window or overhead lamp, keeping the far side and lower body in shade.
    const lights = {
        nurse: {
            shadow:'#100f1a',
            pools:[[.465,.093,.155,'#fff2d771'],[.43,.235,.221,'#ffeac464'],
                [.25,.515,.165,'#ffdfbc96'],[.78,.53,.145,'#c7e1ff71']],
            bounce:[[-1,.23,'#ffc58167'],[1,.51,'#97bcdf48']]
        },
        doctor: {
            shadow:'#0a101b',
            pools:[[.497,.087,.14,'#fff1d95b'],[.48,.259,.28,'#ffeccf48'],
                [.23,.29,.18,'#ffe6c66f'],[.31,.445,.145,'#dae5ff71'],
                [.77,.275,.23,'#ffe2c87b'],[.702,.47,.18,'#fbe1cc7b']],
            bounce:[[0,.07,'#ffcd8658'],[-1,.54,'#8eb9e349']]
        },
        // Ward nine uses coloured incident light. White cloth has to take
        // the colour of the room too, even in the brightest folds.
        fixator: {
            exposure:['#d19765','#a0877b','#62799e'],
            pools:[[.39,.147,.168,'#fff1d5ff'],[.326,.215,.14,'#ffc184e1'],
                [.206,.458,.162,'#ffda9fe1'],[.854,.197,.128,'#abcbef83'],
                [.36,.578,.155,'#e29b6983']],
            bounce:[[-1,.32,'#ffbd77bf'],[1,.27,'#96c8ff88']]
        },
        metronome: {
            exposure:['#99c8ed','#728eb3','#576f95'],
            pools:[[.418,.082,.14,'#f4f8ffed'],[.34,.207,.185,'#98caffac'],
                [.15,.42,.16,'#9acfffa2'],[.772,.132,.177,'#d3e7ffab'],
                [.481,.69,.19,'#92c4ec83'],[.844,.38,.108,'#b9d9feaa'],
                [.48,.94,.086,'#cddffb66'],[.928,.073,.09,'#ffecc1c4']],
            bounce:[[-1,.285,'#a2d9fff8'],[1,.35,'#efd1a54b']]
        },
        duo: {
            exposure:['#7099c3','#9a9290','#dbab77'],
            pools:[[.20,.126,.145,'#fff1def5'],[.154,.256,.14,'#c2dfffba'],
                [.563,.093,.117,'#fff3dede'],[.63,.20,.163,'#ffcf91be'],
                [.393,.43,.101,'#ffebcde4'],[.849,.41,.125,'#edb96e8c']],
            bounce:[[-1,.36,'#99d3ffcf'],[1,.34,'#ffb351d6']]
        }
    };

    // Bake a low-frequency lighting pass once per entrance, independent of
    // the viewport. Soft, displaced occlusion keeps reflected light on the
    // side facing its source, including the gaps between limbs and braces.
    function lightMap(image,id) {
        const {shadow,pools,bounce,exposure}=lights[id];
        const map=document.createElement('canvas');
        const h=192, w=Math.round(h*image.naturalWidth/image.naturalHeight);
        map.width=w; map.height=h;
        const ctx=map.getContext('2d');
        if (!ctx) return null;
        function pool(c,x,y,r,colour) {
            const wash=c.createRadialGradient(x*w,y*h,0,x*w,y*h,r*h);
            wash.addColorStop(0,colour);
            wash.addColorStop(1,colour.slice(0,7)+'00');
            c.fillStyle=wash;
            c.fillRect(0,0,w,h);
        }
        if (exposure) {
            const side=ctx.createLinearGradient(0,0,w,0);
            exposure.forEach((colour,i)=>side.addColorStop(i/2,colour));
            ctx.fillStyle=side;
            ctx.fillRect(0,0,w,h);
        }
        const shade=ctx.createLinearGradient(0,0,0,h);
        const tint=shadow || '#0c1422';
        shade.addColorStop(0,tint+(exposure?'00':'24'));
        shade.addColorStop(.43,tint+(exposure?'15':'42'));
        shade.addColorStop(.71,tint+(exposure?'37':'72'));
        shade.addColorStop(1,tint+(exposure?'53':'90'));
        ctx.globalCompositeOperation='source-over';
        ctx.fillStyle=shade;
        ctx.fillRect(0,0,w,h);
        if (exposure) ctx.globalCompositeOperation='screen';
        for (const [x,y,r,colour] of pools) pool(ctx,x,y,r,colour);
        const spill=document.createElement('canvas');
        spill.width=w; spill.height=h;
        const c=spill.getContext('2d');
        if (!c) return null;
        for (const [side,y,colour] of bounce) {
            c.clearRect(0,0,w,h);
            c.save();
            pool(c,.5+side*.29,y,.63,colour);
            c.globalCompositeOperation='destination-out';
            c.filter='blur(4px)';
            c.drawImage(image,-side*5,side?2:6,w,h);
            c.restore();
            ctx.drawImage(spill,0,0);
        }
        image.parentElement.style.setProperty('--actor-light','url("'+map.toDataURL()+'")');
        return map;
    }

    // The centre of support is in portrait coordinates. Sway is expressed
    // in units of figure height so the doctor's wide frame doesn't exaggerate it.
    const rigs = {
        nurse:     {pivot:.47, chest:[.54,.235], period:4.25, sway:-.008, lift:.010},
        doctor:    {pivot:.50, chest:[.50,.28],  period:3.15, sway: .007, lift:.012},
        fixator:   {pivot:.41, chest:[.49,.25],  period:3.46, sway:-.011, lift:.011},
        metronome: {pivot:.465,chest:[.46,.21],  period:4.78, sway: .012, lift:.009}
    };
    const pair = [
        {...rigs.fixator, pivot:.24, chest:[.22,.23]},
        {...rigs.metronome, pivot:.53, chest:[.57,.21]}
    ];

    function smooth(a,b,x) {
        const t = Math.max(0,Math.min(1,(x-a)/(b-a)));
        return t*t*(3-2*t);
    }

    // Shift weight through the whole pose. Keep the torso nearly rigid,
    // flex through the knees, and taper to zero at the soles. Only the
    // actual supporting leg is grounded in the two ballet poses.
    function skin(id, aspect) {
        const vertices = [], indices = [];
        const cols = 48, rows = 64;
        for (let j=0; j<=rows; j++) {
            for (let i=0; i<=cols; i++) {
                const x=i/cols, y=j/rows;
                const right = id==='duo' && x>.395;
                const rig = id==='duo' ? pair[Number(right)] : rigs[id];
                const [cx,cy]=rig.chest;
                const ground=id==='duo' ? .91 : .95;
                const weight=1-smooth(.36,ground,y);
                const dx=rig.sway*(ground-y)*(1-smooth(ground-.12,ground,y))/aspect;
                const dy=(rig.sway*(x-rig.pivot)*aspect-rig.lift)*weight;
                const ribs=1-smooth(.04,.17,Math.hypot((x-cx)*aspect,y-cy));
                // Both wrists share one short arc through the interlocked
                // fingers. Let each forearm follow its own shoulder.
                const grip=id==='duo' ? (1-smooth(.048,.105,Math.abs(x-.395))) *
                    smooth(.27,.375,y)*(1-smooth(.475,.55,y)) : 0;
                vertices.push(x,y,dx,dy,ribs*.009,cx,cy,Number(right),grip);
                if (j<rows && i<cols) {
                    const k=j*(cols+1)+i, n=k+cols+1;
                    indices.push(k,n,k+1,k+1,n,n+1);
                }
            }
        }
        return {vertices:new Float32Array(vertices),indices:new Uint16Array(indices)};
    }

    const vertex = `
        attribute vec2 uv;
        attribute vec3 lift;
        attribute vec2 chest;
        attribute float second;
        attribute float grip;
        uniform vec3 breath;
        uniform vec2 sway;
        varying vec2 texcoord;
        varying float light;
        void main(){
            float phase = mix(breath.x,breath.y,second);
            float balance = mix(sway.x,sway.y,second);
            vec3 shift = lift * vec3(balance,phase,phase);
            vec3 p = vec3(uv,0.) + mix(shift,vec3(0.,-.007,0.)*breath.z,grip);
            vec2 xy = chest + (p.xy-chest)/(1.-p.z);
            gl_Position = vec4((xy-.5)*vec2(1.,-1.)/.52,0.,1.);
            texcoord = uv;
            light = 1. + p.z*1.6;
        }`;
    const fragment = `
        precision mediump float;
        uniform sampler2D portrait;
        uniform sampler2D illumination;
        uniform bool exposed;
        varying vec2 texcoord;
        varying float light;
        void main(){
            vec4 pixel = texture2D(portrait,texcoord);
            vec4 room = texture2D(illumination,texcoord);
            // Overlay in premultiplied space shapes midtones without
            // whitening dark creases, clipping highlights or lifting alpha.
            vec3 range = min(pixel.rgb, pixel.a - pixel.rgb);
            vec3 colour = exposed ? pixel.rgb * room.rgb : pixel.rgb + range*(2.*room.rgb - room.a);
            gl_FragColor = vec4(colour*light,pixel.a);
        }`;

    // One reusable context, including when alternating floors. The original
    // img stays in the layout as the accessible, reduced-motion and loss path.
    function renderer(canvas) {
        const gl = canvas.getContext('webgl',{depth:false,antialias:false,alpha:true});
        if (!gl) return null;
        const program = gl.createProgram();
        for (const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
            const shader = gl.createShader(type);
            gl.shaderSource(shader,source);
            gl.compileShader(shader);
            gl.attachShader(program,shader);
            gl.deleteShader(shader);
        }
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program,gl.LINK_STATUS)) return null;
        gl.useProgram(program);
        const breath = gl.getUniformLocation(program,'breath');
        const exposed = gl.getUniformLocation(program,'exposed');
        const sway = gl.getUniformLocation(program,'sway');
        gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
        for (const [name,length,offset] of [['uv',2,0],['lift',3,2],['chest',2,5],['second',1,7],['grip',1,8]]) {
            const loc=gl.getAttribLocation(program,name);
            gl.enableVertexAttribArray(loc);
            gl.vertexAttribPointer(loc,length,gl.FLOAT,false,36,offset*4);
        }
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
        for (const [unit,name] of ['portrait','illumination'].entries()) {
            gl.activeTexture(gl.TEXTURE0+unit);
            gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
            gl.uniform1i(gl.getUniformLocation(program,name),unit);
            gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
        }
        let count;
        return {
            load(image,id,map) {
                const aspect=image.naturalWidth/image.naturalHeight;
                const mesh=skin(id,aspect);
                count=mesh.indices.length;
                gl.uniform1i(exposed,lights[id].exposure ? 1 : 0);
                gl.bufferData(gl.ARRAY_BUFFER,mesh.vertices,gl.STATIC_DRAW);
                gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,mesh.indices,gl.STATIC_DRAW);
                gl.activeTexture(gl.TEXTURE0);
                gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
                gl.activeTexture(gl.TEXTURE1);
                gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,map);
            },
            resize(image) {
                const box=image.getBoundingClientRect();
                const density=2;
                const height=Math.min(960,Math.round(box.height*1.04*density));
                const width=Math.round(height*image.naturalWidth/image.naturalHeight);
                if (!height || (height===canvas.height && width===canvas.width)) return;
                canvas.height=height;
                canvas.width=width;
                gl.viewport(0,0,width,height);
            },
            draw(a,b,balanceA,balanceB,grip) {
                gl.clear(gl.COLOR_BUFFER_BIT);
                gl.uniform3f(breath,a,b,grip);
                gl.uniform2f(sway,balanceA,balanceB);
                gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,0);
            }
        };
    }

    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden','true');
    let gpu, active, frame, last=0;
    function pause() {
        cancelAnimationFrame(frame);
        frame=0;
        active?.figure.removeAttribute('data-moving');
        canvas.hidden=true;
    }
    function inhale(seconds, period) {
        const t=(seconds/period)%1;
        return smooth(0,.39,t)*(1-smooth(.43,.97,t));
    }
    function paint(now) {
        last=now;
        const {id,living}=active;
        const [a,b]=id==='duo'?['fixator','metronome']:[id,null];
        const first=living.has(a), second=b && living.has(b);
        const seconds=now/1000;
        const left=first ? inhale(seconds,rigs[a].period) : 0;
        const right=second ? inhale(seconds+1.63,rigs[b].period) : 0;
        // The weight shift slightly anticipates the breath. A defeated
        // sister stops moving, including her side of the handclasp.
        gpu.draw(left,right,
            first ? inhale(seconds+.21,rigs[a].period) : 0,
            second ? inhale(seconds+1.84,rigs[b].period) : 0,
            first && second ? (left+right)/2 : 0);
    }
    function draw(now) {
        if (!active.figure.isConnected) return detach();
        frame=requestAnimationFrame(draw);
        if (now-last>=40) paint(now);
    }
    function sync() {
        if (!active) return;
        const {image,id,figure,living,visible}=active;
        if (!figure.isConnected) return detach();
        if (!visible || document.hidden || !image.complete || !image.naturalWidth) return pause();
        try {
            if (active.map===undefined) active.map=lightMap(image,id);
            if (!active.map || !living.size || reduced.matches) return pause();
            if (frame) return;
            if (gpu===undefined) gpu=renderer(canvas);
            if (!gpu) return;
            gpu.load(image,id,active.map);
            gpu.resize(image);
            image.after(canvas);
            paint(performance.now());
            canvas.hidden=false;
            figure.setAttribute('data-moving','');
            frame=requestAnimationFrame(draw);
        } catch {
            // A restricted canvas must never prevent entry into a fight.
            pause();
        }
    }
    const visible=new IntersectionObserver(entries=>{
        for (const e of entries) if (e.target===active?.figure) active.visible=e.isIntersecting;
        sync();
    });
    const size=new ResizeObserver(()=>{
        if (!frame) return;
        gpu.resize(active.image);
        paint(performance.now());
    });
    reduced.addEventListener('change',sync);
    document.addEventListener('visibilitychange',sync);
    canvas.addEventListener('webglcontextlost',e=>{ e.preventDefault(); pause(); gpu=null; });
    canvas.addEventListener('webglcontextrestored',()=>{ gpu=undefined;sync(); });

    function detach() {
        pause();
        visible.disconnect();
        size.disconnect();
        active?.image.removeEventListener('load',sync);
        canvas.remove();
        active=null;
    }
    function animate(image,figure,id) {
        detach();
        const slot = {image,figure,id,living:new Set([id]),visible:false};
        active=slot;
        image.addEventListener('load',sync);
        visible.observe(figure);
        size.observe(figure);
        return {setLiving(ids) {
            slot.living=new Set(ids);
            if (slot===active) sync();
        }};
    }
    return Object.freeze({mount});
})();
