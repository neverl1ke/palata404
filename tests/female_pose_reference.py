"""Approved weapon foreground over the canonical body, independent of display adapter."""
import base64
import io
from PIL import Image
from tests.asset_history import female_proportions_revision


def canonical_female_melee_reference(page):
    source='base_female.png?v='+female_proportions_revision()['runtime']['base_female.png']['sha256'][:8]
    encoded=page.evaluate('''async source=>{
        const [{config},{AvatarEngine}]=await Promise.all([
            import('./avatar-core/approved/config.mjs'),
            import('./avatar-core/approved/female/runtime/engine.mjs')]);
        const [{resources:archived},{resources:shared}]=await Promise.all([config('female'),config('male')]);
        const resources=structuredClone(archived);
        const item=resources.json['equipment-weapons.json'].items.find(i=>i.id==='gear-knife');
        resources.images[item.image]=shared.images[item.image];
        const rigCanvas=document.createElement('canvas');rigCanvas.width=941;rigCanvas.height=1672;
        const rig=await AvatarEngine.create(rigCanvas,{gender:'female',resources,nativeResolution:true,transitionMs:0,background:'transparent'});
        try{
            rig.pause();await rig.equipWeaponItem('gear-knife');rig.time=0;rig.render();
            const body=new Image();body.src=source;await body.decode();
            const output=document.createElement('canvas');output.width=1200;output.height=1672;
            const context=output.getContext('2d');context.drawImage(body,0,0);context.drawImage(rig.weaponCanvas,0,0);
            return output.toDataURL().split(',')[1];
        }finally{rig.destroy()}
    }''',source)
    return Image.open(io.BytesIO(base64.b64decode(encoded))).convert('RGBA')
