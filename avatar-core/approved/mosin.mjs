export const MOSIN_ID = 'gear-mosin';

// Registration of the artwork at the wrist and fore-end contacts. The avatar
// targets come from the approved rifle pose for each character.
// The lower reference points lift the butt above the forearm while the same
// two avatar targets keep the receiver and forestock seated in the palms.
const primaryContact = [610, 455];
const supportContact = [1370, 356];
let pendingArt;

export function loadMosin() {
    if (!pendingArt) {
        const image = new Image();
        image.src = new URL('../assets/weapons/mosin/mosin-sniper.png?v=e4f7e381d008', import.meta.url).href;
        pendingArt = image.decode().then(() => image);
        pendingArt.catch(() => { pendingArt = null; });
    }
    return pendingArt;
}

export function drawMosin(context, image, primary, support) {
    const dx = supportContact[0] - primaryContact[0];
    const dy = supportContact[1] - primaryContact[1];
    const x = support[0] - primary[0];
    const y = support[1] - primary[1];
    const lengthSquared = dx * dx + dy * dy;
    const a = (x * dx + y * dy) / lengthSquared;
    const b = (y * dx - x * dy) / lengthSquared;

    context.save();
    context.transform(a, b, -b, a,
        primary[0] - a * primaryContact[0] + b * primaryContact[1],
        primary[1] - b * primaryContact[0] - a * primaryContact[1]);
    context.drawImage(image, 0, 0);
    context.restore();
}
