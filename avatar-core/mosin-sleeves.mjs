// Local refinements of the registered rifle-pose textile. The garment alpha,
// cuff and silhouette stay in their original coordinates.
const sleeves = {
    male: {
        seams: [[[235,488],[411,573]],[[237,545],[254,490]],[[641,583],[765,558]]],
        primary: [224,535,65,55],
        support: [714,595,72,50],
    },
    female: {
        seams: [[[201,476],[367,533]],[[201,522],[218,478]],[[637,578],[740,570]]],
        primary: [210,517,58,44],
        support: [692,586,62,41],
    },
};
const blurOffsets = [-18,-12,-6,0,6,12,18];
const blurWeights = [1,2,3,4,3,2,1];
const pixelsPerRow = 941;

function ease(value) {
    const t = Math.max(0, Math.min(1, value));
    return t * t * (3 - 2 * t);
}

function alongSeam(source, x, y, start, end, result) {
    const dx = end[0] - start[0], dy = end[1] - start[1];
    const length = Math.hypot(dx,dy), ux = dx/length, uy = dy/length;
    const px = x-start[0], py = y-start[1];
    const along = px*ux+py*uy, across = py*ux-px*uy;
    const half = 16;
    const strength = ease(along/19)*ease((length-along)/25)*ease((half-Math.abs(across))/7);
    if (!strength) return 0;
    const left = (Math.round(y-(across+half)*ux)*pixelsPerRow+Math.round(x+(across+half)*uy))*4;
    const right = (Math.round(y-(across-half)*ux)*pixelsPerRow+Math.round(x+(across-half)*uy))*4;
    if (!(source[left+3]>=215&&source[right+3]>=215)) return 0;
    const blend=ease((across+half)/(2*half));
    for(let channel=0;channel<3;channel++) result[channel]=source[left+channel]*(1-blend)+source[right+channel]*blend;
    return strength*.89;
}

function softenFold(source,x,y,patch,slope,output) {
    const [cx,cy,rx,ry]=patch;
    const radius=((x-cx)/rx)**2+((y-cy)/ry)**2;
    const strength=ease((1-radius)*1.8);
    if(!strength)return 0;
    output.fill(0);
    let weight=0;
    for(let i=0;i<blurOffsets.length;i++){
        const offset=blurOffsets[i];
        const index=((y+offset)*pixelsPerRow+x+Math.round(offset*slope))*4;
        const contribution=blurWeights[i]*source[index+3]/255;
        for(let channel=0;channel<3;channel++)output[channel]+=source[index+channel]*contribution;
        weight+=contribution;
    }
    if(weight<8)return 0;
    const index=(y*pixelsPerRow+x)*4;
    const above=index-pixelsPerRow*8,below=index+pixelsPerRow*8;
    const grain=source[above+3]>215&&source[below+3]>215;
    for(let channel=0;channel<3;channel++){
        output[channel]/=weight;
        if(grain)output[channel]+=(source[index+channel]-(source[above+channel]+source[below+channel])/2)*.4;
    }
    return strength*.92;
}

export function refineMosinElbows(context, gender) {
    const {primary,support,seams}=sleeves[gender];
    const top=448,bottom=656;
    const image=context.getImageData(0,top,pixelsPerRow,bottom-top);
    const source=image.data.slice();
    const folded=[0,0,0],joined=[0,0,0],corner=[0,0,0];
    const local=([x,y,rx,ry])=>[x,y-top,rx,ry];
    const primaryPatch=local(primary),supportPatch=local(support);
    const [[insideStart,insideEnd],[cornerStart,cornerEnd],[outsideStart,outsideEnd]]=
        seams.map(line=>line.map(([x,y])=>[x,y-top]));
    for(const [left,right,patch,slope,primaryArm] of [
        [148,428,primaryPatch,-.38,true],
        [624,796,supportPatch,.3,false],
    ]){
        const start=primaryArm?insideStart:outsideStart, end=primaryArm?insideEnd:outsideEnd;
        for(let y=20;y<image.height-20;y++){
            for(let x=left;x<right;x++){
                const index=(y*pixelsPerRow+x)*4;
                if(source[index+3]<215)continue;
                const fold=softenFold(source,x,y,patch,slope,folded);
                const join=alongSeam(source,x,y,start,end,joined)*(primaryArm?1:.68);
                const round=primaryArm?alongSeam(source,x,y,cornerStart,cornerEnd,corner):0;
                if(!fold&&!join&&!round)continue;
                for(let channel=0;channel<3;channel++){
                    const tone=source[index+channel]*(1-fold)+folded[channel]*fold;
                    const seam=tone*(1-join)+joined[channel]*join;
                    image.data[index+channel]=seam*(1-round)+corner[channel]*round;
                }
            }
        }
    }
    context.putImageData(image,0,top);
}
