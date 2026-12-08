// Exact ownership curves from the reviewed BR-1 knife-fit package (2026-11-23).
// Only composed arm/sleeve pixels are restored; this module owns no body artwork.
const BODY=941,HEIGHT=1672;
function canvas(width=BODY){const c=document.createElement('canvas');c.width=width;c.height=HEIGHT;return c;}
function snapshot(image){const c=canvas(image.width);c.getContext('2d').drawImage(image,0,0);return c;}
const supportCanvases=new WeakMap();
function readableSupport(image){
    if(typeof image.getContext==='function')return image;
    if(!supportCanvases.has(image)){
        const c=canvas();c.getContext('2d').drawImage(image,0,0);supportCanvases.set(image,c);
    }
    return supportCanvases.get(image);
}

const maleRestRight='M0 334 H304 C318 341 329 354 332 374 C330 397 321 421 317 442 C318 460 325 485 329 507 C332 527 333 548 330 570 C326 592 317 612 309 628 L0 628 Z';
const maleRestLeft='M941 334 H642 C628 344 617 359 614 377 C617 400 626 425 630 444 C629 462 629 484 632 507 C634 525 638 544 642 560 C647 581 655 599 666 614 L941 614 Z';
const maleShirtRight='M0 332 H308 C324 342 333 359 335 381 C337 405 337 426 333 448 C330 469 328 493 326 517 C322 542 321 562 316 581 C309 600 303 613 296 626 L0 626 Z';
const maleShirtLeft='M941 332 H636 C622 343 612 362 610 385 C611 409 614 432 619 454 C622 475 623 496 625 519 C628 544 631 566 639 590 C645 609 650 620 656 630 L941 630 Z';
const femaleRestLeft='M941 235 H639 C632 276 620 307 611 330 C603 353 602 377 608 397 C613 420 608 448 602 476 Q599 496 608 521 Q616 546 624 564 H941 Z';
const femaleShirtLeft='M941 235 H644 C634 274 623 307 616 333 C610 356 611 379 618 402 C624 428 622 457 617 484 Q613 510 619 535 Q625 555 632 573 H941 Z';
const upper={
    male:{
        idle:{
            base:[maleRestRight,maleRestLeft],
            shirt:[maleShirtRight,maleShirtLeft],
        },
        melee:{
            base:['M0 334 H304 C320 343 330 360 332 382 C332 403 326 424 320 444 C319 463 323 483 325 506 C325 528 322 548 315 568 C308 588 299 604 290 620 L0 620 Z',maleRestLeft],
            shirt:['M0 332 H308 C324 343 335 359 337 381 C338 405 335 429 330 451 C326 473 324 496 322 517 C320 540 316 558 309 577 C302 596 295 611 286 625 L0 625 Z',maleShirtLeft],
        },
        rifle:{
            base:[
                'M0 332 H304 C320 340 332 356 335 374 C333 392 325 409 326 422 C329 435 335 445 334 457 C329 477 319 495 306 514 C301 524 296 535 290 546 L0 546 Z',
                'M941 332 H680 C659 344 645 363 636 387 C639 407 642 430 636 451 C625 473 615 493 614 512 C617 534 625 554 633 575 C639 594 642 611 652 629 L941 629 Z',
            ],
            shirt:[
                'M0 332 H308 C327 344 338 365 341 389 C343 412 338 433 330 453 C324 472 317 489 304 504 C284 516 263 521 238 522 L0 522 Z',
                'M941 332 H667 C648 344 634 365 630 389 C629 412 631 433 635 453 C637 472 635 491 632 512 C631 535 636 557 644 579 C655 600 667 615 677 630 L941 630 Z',
            ],
        },
    },
    female:{
        idle:{
            base:['M0 235 H311 C317 274 329 309 336 332 C343 357 342 379 337 398 C335 419 340 447 345 473 Q350 492 343 514 Q335 542 325 563 L0 585 Z',femaleRestLeft],
            shirt:['M0 235 H307 C315 274 328 307 339 333 C347 355 349 378 345 399 C340 425 342 455 344 480 Q345 507 339 528 Q334 549 327 568 H0 Z',femaleShirtLeft],
        },
        melee:{
            base:['M0 235 H311 C317 274 328 309 336 332 C343 353 345 375 344 394 Q344 410 341 426 C340 446 344 471 341 490 Q336 521 326 550 L0 578 Z',femaleRestLeft],
            shirt:['M0 235 H307 C315 274 328 307 338 333 C345 355 345 377 340 399 C336 424 339 451 339 478 Q339 504 332 529 Q327 549 323 567 H0 Z',femaleShirtLeft],
        },
        rifle:{
            base:[
                'M0 235 H294 C304 270 317 300 327 325 C334 346 338 369 342 390 Q346 410 338 427 C330 447 322 469 312 491 L301 511 H0 Z',
                'M941 235 H643 C631 273 619 306 612 334 C607 357 609 382 615 404 C621 428 627 451 631 475 Q634 496 650 521 L688 548 H941 Z',
            ],
            shirt:[
                'M0 235 H294 C305 270 317 301 328 326 C337 349 343 371 346 393 Q350 414 341 434 C333 455 322 475 312 495 L298 512 H0 Z',
                'M941 235 H647 C634 273 624 305 619 332 C615 356 620 382 629 406 C638 431 644 456 648 480 Q651 500 667 523 L705 551 H941 Z',
            ],
        },
    },
};
const lower={
    male:{
        shirt:[
            'M196 527 C233 530 265 530 293 536 C314 544 341 550 365 552 C372 558 371 568 377 577 L371 629 C368 643 365 648 357 649 C286 647 225 638 190 624 Z',
            'M681 464 C674 485 662 507 649 526 C638 543 631 558 631 577 C632 609 653 644 695 682 L745 680 L741 464 Z',
        ],
        base:[
            'M0 503 H238 C271 510 303 522 335 530 C396 548 471 546 533 562 L545 675 H0 Z',
            'M677 467 C672 490 663 510 653 528 C643 548 638 569 641 588 C648 619 674 649 695 672 L745 680 L742 467 Z',
        ],
    },
    female:{
        shirt:[
            'M190 485 C232 486 265 497 300 506 C322 510 345 512 365 515 L368 591 C348 594 318 594 291 593 C245 589 219 585 190 577 Z',
            'M668 440 C660 458 649 480 638 498 C627 517 625 536 633 563 C642 590 658 623 685 648 L742 644 L733 440 Z',
        ],
        base:[
            'M188 485 C219 482 244 490 272 501 C313 513 349 514 373 516 L370 571 C348 568 311 573 285 576 C247 581 217 584 189 572 Z',
            'M667 445 C657 465 646 481 636 499 C625 521 625 541 637 568 C651 586 673 619 689 640 L744 642 L734 445 Z',
        ],
    },
};
const smooth=(a,b,value)=>{
    const t=Math.max(0,Math.min(1,(value-a)/(b-a)));
    return t*t*(3-2*t);
};
// In the knife pose the unarmed arm sits above the bra seam. The old
// torso-facing section crossed that seam and picked up part of the chest.
const femaleKnifeLeft='M941 235 H639 C632 276 620 307 611 330 C603 353 602 377 608 397 C610 410 613 422 613 435 C612 453 612 467 613 481 C613 495 608 505 608 514 Q611 538 624 564 H941 Z';
// The wider BR-3 front reaches the separate relaxed forearms. These paths
// follow the transparent gap to the torso; original native alpha owns the edge.
const femaleIdleForearms=[
    'M0 544 H330 C328 554 324 565 321 575 C321 586 320 596 318 606 C316 615 313 622 310 630 H0 Z',
    'M941 544 H617 C621 555 623 566 625 576 C627 587 628 598 630 608 C632 618 635 625 638 632 H941 Z',
];
// Carry the dressed rifle cuff up to the original gripping wrist. The
// surrounding torso stays behind the armor and supplies no replacement pixels.
const maleRifleCuff='M357 548 C368 548 378 553 385 558 C386 573 383 592 382 610 L377 620 L358 615 Z';
const sleeveOwnershipCache=new WeakMap();
function separatedSleeves(image){
    if(!image)return null;
    if(!sleeveOwnershipCache.has(image)){
        const y=530,height=150,source=readableSupport(image).getContext('2d',{willReadFrequently:true}).getImageData(0,y,BODY,height).data;
        const selected=canvas();selected.height=height;
        const ctx=selected.getContext('2d');
        for(let row=0;row<height;row++){
            const alpha=x=>source[(row*BODY+x)*4+3],runs=[];
            for(let x=0;x<BODY;){
                if(alpha(x)<=12){x++;continue;}
                const start=x;while(x<BODY&&alpha(x)>12)x++;
                if(x-start>=16)runs.push([start,x]);
            }
            const torso=runs.find(([a,b])=>a<=470&&b>470);
            if(!torso)continue;
            for(const [a,b]of runs){
                // A connected torso/sleeve row is deliberately left to the
                // reviewed upper-arm paths; only separate side runs qualify.
                if(!(b<torso[0]&&b<430||a>torso[1]&&a>530))continue;
                ctx.fillRect(a,row,b-a,1);
            }
        }
        sleeveOwnershipCache.set(image,{canvas:selected,y});
    }
    return sleeveOwnershipCache.get(image);
}
function foregroundArms({gender,pose,dressed,native,ownership,front,refineKnife=false,refineIdle=false,extendIdleForearms=false,sleeves=null,terminalSleeveOwner=null,extendRifleCuff=false}){
    const state=dressed?'shirt':'base';
    const biceps=upper[gender][pose][state];
    const forearms=pose==='rifle'?lower[gender][state]:[];
    const area=[285,245,380,500];
    const matte=new Uint8ClampedArray(area[2]*area[3]);
    const selected=canvas(BODY),selection=selected.getContext('2d',{willReadFrequently:true});
    for(const [i,side] of ['right','left'].entries()){
        selection.clearRect(0,0,selected.width,selected.height);
        const refinedLeft=gender==='female'&&!dressed&&side==='left'&&
            (refineKnife&&pose==='melee'||refineIdle&&pose==='idle');
        const region=refinedLeft?femaleKnifeLeft:biceps[i];
        selection.fill(new Path2D(region));
        if(forearms[i])selection.fill(new Path2D(forearms[i]));
        if(extendIdleForearms&&gender==='female'&&pose==='idle'&&!dressed)
            selection.fill(new Path2D(femaleIdleForearms[i]));
        if(gender==='male'&&pose==='rifle'&&dressed&&side==='right'&&(terminalSleeveOwner||extendRifleCuff))selection.fill(new Path2D(maleRifleCuff));
        if(ownership?.[side]){
            selection.globalCompositeOperation='destination-in';
            selection.drawImage(ownership[side],0,0);
            selection.globalCompositeOperation='source-over';
        }
        const mask=selection.getImageData(...area).data;
        for(let index=0;index<matte.length;index++)matte[index]=Math.max(matte[index],mask[index*4+3]);
    }
    if(sleeves){
        selection.clearRect(0,0,selected.width,selected.height);
        selection.drawImage(sleeves.canvas,0,sleeves.y);
        const mask=selection.getImageData(...area).data;
        for(let index=0;index<matte.length;index++)matte[index]=Math.max(matte[index],mask[index*4+3]);
    }
    if(terminalSleeveOwner){
        // A fitted top may end its primary rifle sleeve before the legacy PJ
        // cuff curve. Restore only its own alpha there, never torso cloth.
        const owner=readableSupport(terminalSleeveOwner).getContext('2d',{willReadFrequently:true}).getImageData(...area).data;
        for(let n=0;n<matte.length;n++){
            const x=area[0]+n%area[2],y=area[1]+Math.floor(n/area[2]);
            if(x<430&&y>=620)matte[n]=matte[n]*owner[n*4+3]/255;
        }
    }
    const armor=front.getContext('2d',{willReadFrequently:true}).getImageData(...area).data;
    const foreground=canvas(BODY),ctx=foreground.getContext('2d',{willReadFrequently:true});
    ctx.drawImage(native,0,0);
    const arm=ctx.getImageData(...area);
    for(let n=0;n<matte.length;n++){
        const i=n*4+3,alpha=arm.data[i];
        arm.data[i]=armor[i]?alpha*matte[n]/255*smooth(12,52,alpha):0;
    }
    ctx.clearRect(0,0,foreground.width,foreground.height);
    ctx.putImageData(arm,area[0],area[1]);
    return foreground;
}

// The approved male provider reuses one raster canvas; copy each draw immediately.
function maleOwnership(engine,pose){
    const native=engine.scene?.engine;
    if(!native)throw new Error('BR-1 requires the approved male pose provider');
    if(pose!=='rifle'){
        const frame=native.compute();
        return Object.fromEntries(['right','left'].map(side=>{
            const c=canvas();native.drawMaleArm(side,frame,false,c.getContext('2d'));return [side,c];
        }));
    }
    const ctx=native.compositeCtx,ordinary=ctx.drawImage,surfaces=[];
    ctx.drawImage=function(image,...args){
        if(image instanceof HTMLCanvasElement&&image.width===BODY&&image.height===HEIGHT)surfaces.push(snapshot(image));
        return ordinary.call(this,image,...args);
    };
    try{engine.render();}finally{ctx.drawImage=ordinary;}
    if(surfaces.length!==3)throw new Error('BR-1 requires both approved male rifle arms');
    return {right:surfaces[1],left:surfaces[2]};
}
export function br1Foreground(engine,{native,front,dressed,sleeveOwnerMask=null,rifleCuffOwnership=false}){
    const {gender,pose}=engine;
    if(!['idle','melee','rifle'].includes(pose))throw new Error('BR-1 has no '+pose+' ownership');
    const ownership=gender==='male'&&!dressed?maleOwnership(engine,pose):null;
    return foregroundArms({gender,pose,dressed,native,front:readableSupport(front),ownership,refineKnife:true,extendRifleCuff:rifleCuffOwnership,
        terminalSleeveOwner:gender==='male'&&pose==='rifle'&&dressed?sleeveOwnerMask:null});
}
export function isReviewedArmorOwner(profile){
    return ['br1-reviewed-20261123','br2-reviewed-20261205','br3-reviewed-20261205'].includes(profile);
}
export function armorForeground(engine,{native,front,dressed,profile,pjSleeves=null,sleeveOwnerMask=null,rifleCuffOwnership=false}){
    if(profile==='br1-reviewed-20261123')return br1Foreground(engine,{native,front,dressed,sleeveOwnerMask,rifleCuffOwnership});
    if(!isReviewedArmorOwner(profile))throw new Error('Unknown armor ownership: '+profile);
    const {gender,pose}=engine;
    if(!['idle','melee','rifle'].includes(pose))throw new Error('Armor has no '+pose+' ownership');
    const ownership=gender==='male'&&!dressed?maleOwnership(engine,pose):null;
    return foregroundArms({gender,pose,dressed,native,front:readableSupport(front),ownership,
        refineKnife:true,refineIdle:true,extendRifleCuff:true,extendIdleForearms:profile==='br3-reviewed-20261205',
        terminalSleeveOwner:gender==='male'&&pose==='rifle'&&dressed?sleeveOwnerMask:null,
        sleeves:profile==='br3-reviewed-20261205'&&dressed&&['idle','melee'].includes(pose)?separatedSleeves(pjSleeves):null});
}
