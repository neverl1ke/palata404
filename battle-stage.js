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
        fixator: {
            shadow:'#100d1d',
            pools:[[.38,.137,.135,'#ffedcd7b'],[.425,.255,.21,'#ffe3c261'],
                [.269,.452,.148,'#ffdfb576'],[.862,.205,.185,'#cbe4ff71']],
            bounce:[[-1,.25,'#ffad5485'],[1,.21,'#89bfff65']]
        },
        metronome: {
            shadow:'#051e39',
            pools:[[.397,.073,.142,'#e1f5ff48'],[.365,.214,.21,'#d4edff58'],
                [.108,.456,.179,'#cde9ff63'],[.79,.141,.168,'#e9f6ff60']],
            bounce:[[-1,.29,'#84caff75'],[1,.63,'#ffbf845b']]
        },
        duo: {
            shadow:'#120f18',
            pools:[[.198,.117,.126,'#e1f4ff70'],[.17,.248,.17,'#d1e9ff58'],
                [.572,.083,.145,'#fff0d345'],[.598,.216,.167,'#ffe8ca5a'],
                [.073,.381,.118,'#cce4ff56'],[.395,.419,.095,'#fff1d275'],
                [.807,.42,.166,'#ffdcaf63']],
            bounce:[[-1,.36,'#9dcdfb63'],[1,.31,'#ffb96072']]
        }
    };

    // Bake a low-frequency lighting pass once per entrance, independent of
    // the viewport. Soft, displaced occlusion keeps reflected light on the
    // side facing its source, including the gaps between limbs and braces.
    function lightMap(image,id) {
        const {shadow,pools,bounce}=lights[id];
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
        const shade=ctx.createLinearGradient(0,0,0,h);
        shade.addColorStop(0,shadow+'24');
        shade.addColorStop(.43,shadow+'42');
        shade.addColorStop(.71,shadow+'72');
        shade.addColorStop(1,shadow+'90');
        ctx.fillStyle=shade;
        ctx.fillRect(0,0,w,h);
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

    // Local joint coordinates and timing in the approved poses. The two
    // performers share one drawing in 912, but not a respiratory cycle.
    const rigs = {
        nurse:     {neck:[.49,.16], chest:[.54,.235], hip:.44, period:4.25, lean:-.004, lift:.013},
        doctor:    {neck:[.50,.20], chest:[.50,.28],  hip:.54, period:3.15, lean:.002,  lift:.016},
        fixator:   {neck:[.41,.18], chest:[.49,.25],  hip:.43, period:3.46, lean:-.008, lift:.013},
        metronome: {neck:[.42,.14], chest:[.46,.21],  hip:.335,period:4.78, lean:.005,  lift:.012}
    };
    const pair = [
        {...rigs.fixator,neck:[.22,.16],chest:[.22,.23],hip:.405},
        {...rigs.metronome,neck:[.56,.14],chest:[.57,.21],hip:.32}
    ];

    function smooth(a,b,x) {
        const t = Math.max(0,Math.min(1,(x-a)/(b-a)));
        return t*t*(3-2*t);
    }

    // Skin the thorax, shoulder girdle and head once. Store the displacement
    // per vertex at full inspiration. Nothing below the waist is resampled
    // in motion. In particular the high kick and clasped hands are fixed.
    function skin(id, aspect) {
        const vertices = [], indices = [];
        const cols = 48, rows = 64;
        for (let j=0; j<=rows; j++) {
            for (let i=0; i<=cols; i++) {
                const x=i/cols, y=j/rows;
                const right = id==='duo' && x>.395;
                const rig = id==='duo' ? pair[Number(right)] : rigs[id];
                const [cx,cy]=rig.chest, [nx,ny]=rig.neck;
                let weight=1-smooth(cy-.035,rig.hip,y);
                if (id==='duo') weight*=smooth(0,.095,Math.abs(x-.395));
                if (right) weight*=1-smooth(.635,.724,x);
                const head = (1-smooth(ny-.042,ny+.026,y)) * (1-smooth(.08,.155,Math.abs(x-nx)));
                const ribs = weight * (1-head) * smooth(ny-.072,ny+.035,y);
                const shoulder = Math.max(-1,Math.min(1,(x-cx)/.125));
                // Weight shifts forward along the ribcage normal. A small
                // rotation about the base of the neck keeps the face rigid.
                const tilt = rig.lean * 4 * head;
                const dx = weight*(rig.lean - (y-ny)*tilt/aspect) + ribs*shoulder*.004;
                const dy = weight*((x-nx)*tilt*aspect - rig.lift*(1-.28*head));
                const dz = ribs*(1-smooth(.07,.22,Math.abs(x-cx)))*.025;
                vertices.push(x,y,dx,dy,dz,cx,cy,Number(right));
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
        uniform vec2 breath;
        varying vec2 texcoord;
        varying float light;
        void main(){
            float phase = mix(breath.x,breath.y,second);
            vec3 p = vec3(uv,0.) + lift*phase;
            vec2 xy = chest + (p.xy-chest)/(1.-p.z);
            gl_Position = vec4((xy-.5)*vec2(1.,-1.)/.52,0.,1.);
            texcoord = uv;
            light = 1. + p.z*1.6;
        }`;
    const fragment = `
        precision mediump float;
        uniform sampler2D portrait;
        uniform sampler2D illumination;
        varying vec2 texcoord;
        varying float light;
        void main(){
            vec4 pixel = texture2D(portrait,texcoord);
            vec4 room = texture2D(illumination,texcoord);
            // Overlay in premultiplied space shapes midtones without
            // whitening dark creases, clipping highlights or lifting alpha.
            vec3 range = min(pixel.rgb, pixel.a - pixel.rgb);
            vec3 colour = pixel.rgb + range*(2.*room.rgb - room.a);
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
        gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
        for (const [name,length,offset] of [['uv',2,0],['lift',3,2],['chest',2,5],['second',1,7]]) {
            const loc=gl.getAttribLocation(program,name);
            gl.enableVertexAttribArray(loc);
            gl.vertexAttribPointer(loc,length,gl.FLOAT,false,32,offset*4);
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
            draw(a,b) {
                gl.clear(gl.COLOR_BUFFER_BIT);
                gl.uniform2f(breath,a,b);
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
        gpu.draw(living.has(a)?inhale(now/1000,rigs[a].period):0,
            b && living.has(b)?inhale(now/1000+1.63,rigs[b].period):0);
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
