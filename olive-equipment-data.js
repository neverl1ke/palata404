// Cosmetic registrations use exact native artwork; they do not grant inventory or stats.
(() => {
    const placement = { x:0, y:0, width:941, height:1672 };
    const poses = source => ({ idle:source, melee:source, rifle:source });
    const helmetArt = {
        "1": {
            "male": "assets/wardrobe/headwear/helmets/br1/male.png?v=d72bb0218987",
            "female": "assets/wardrobe/headwear/helmets/br1/female.png?v=9db206746758",
            "thumbnail": "assets/wardrobe/headwear/helmets/br1/thumbnail.webp?v=b0896d959974"
        },
        "3": {
            "male": "assets/wardrobe/headwear/helmets/br3/male.png?v=909b74bb1919",
            "female": "assets/wardrobe/headwear/helmets/br3/female.png?v=c6424b30735e",
            "thumbnail": "assets/wardrobe/headwear/helmets/br3/thumbnail.webp?v=0d44c22da767"
        },
        "4": {
            "male": "assets/wardrobe/headwear/helmets/br4/male.png?v=2c50731b0618",
            "female": "assets/wardrobe/headwear/helmets/br4/female.png?v=f27bfdeb930d",
            "thumbnail": "assets/wardrobe/headwear/helmets/br4/thumbnail.webp?v=52ac8b5b87dd"
        },
        "5": {
            "male": "assets/wardrobe/headwear/helmets/br5/male.png?v=7cb14b3565a7",
            "female": "assets/wardrobe/headwear/helmets/br5/female.png?v=233b190344db",
            "thumbnail": "assets/wardrobe/headwear/helmets/br5/thumbnail.webp?v=0424d75a6543"
        },
        "6": {
            "male": "assets/wardrobe/headwear/helmets/br6/male.png?v=0617c18dfd63",
            "female": "assets/wardrobe/headwear/helmets/br6/female.png?v=3be57de46093",
            "thumbnail": "assets/wardrobe/headwear/helmets/br6/thumbnail.webp?v=c1cb331b34fc"
        },
        "7": {
            "male": "assets/wardrobe/headwear/helmets/br7/male.png?v=d6789c65d160",
            "female": "assets/wardrobe/headwear/helmets/br7/female.png?v=1f728df5b616",
            "thumbnail": "assets/wardrobe/headwear/helmets/br7/thumbnail.webp?v=f4021210f3c0"
        }
    };
    const sneakerArt = {
        "male": {
            "front": "assets/wardrobe/clothing/patient/olive/male/footwear.png?v=a70f90c5b2c8",
            "mask": "assets/wardrobe/clothing/patient/olive/male/mask-footwear.png?v=c0dec486ea09",
            "thumbnail": "assets/wardrobe/clothing/patient/olive/male/thumbnail.webp?v=f1993c5006ba"
        },
        "female": {
            "front": "assets/wardrobe/clothing/patient/olive/female/footwear.png?v=3f20fc11f123",
            "mask": "assets/wardrobe/clothing/patient/olive/female/mask-footwear.png?v=289aaf9d77d3",
            "thumbnail": "assets/wardrobe/clothing/patient/olive/female/thumbnail.webp?v=bc80906419ca"
        }
    };
    const helmetLayers = level => ({
        genders:['male','female'], fittedToGender:true, headwearKind:'helmet', coversHair:true,
        genderVariants:{male:helmetArt[level].male, female:helmetArt[level].female},
        thumbnail:helmetArt[level].thumbnail, placement, renderOrder:20,
        artApproval:'approved-20261205'
    });
    // The original owned BR-1 item keeps its ID, name and inventory binding.
    Object.assign(PAPER_DOLL_ITEMS.find(item=>item.id==='gear-helmet'), helmetLayers(1));
    for (const level of [3,4,5,6,7]) PAPER_DOLL_ITEMS.push({
        id:'gear-helmet-br'+level, slot:'headwear', name:'Шолом БР-'+level,
        description:'Окремий головний убір для комплекту спорядження.', icon:'helmet',
        availableByDefault:true, ...helmetLayers(level)
    });
    const armorArt = {
        "2": {
            "variants": {
                "male": {
                    "idle": "assets/wardrobe/armor/br2/male/idle-front.png?v=2885d0aa9a3e",
                    "melee": "assets/wardrobe/armor/br2/male/melee-front.png?v=836457996471",
                    "rifle": "assets/wardrobe/armor/br2/male/idle-front.png?v=2885d0aa9a3e"
                },
                "female": {
                    "idle": "assets/wardrobe/armor/br2/female/idle-front.png?v=8387f2ada534",
                    "melee": "assets/wardrobe/armor/br2/female/melee-front.png?v=7224c0e16ad1",
                    "rifle": "assets/wardrobe/armor/br2/female/idle-front.png?v=8387f2ada534"
                }
            },
            "thumbnail": "assets/wardrobe/armor/br2/thumbnail.webp?v=ab49a04a0b98"
        },
        "3": {
            "variants": {
                "male": {
                    "idle": "assets/wardrobe/armor/br3/male/idle-front.png?v=0db8c33c4c20",
                    "melee": "assets/wardrobe/armor/br3/male/melee-front.png?v=d0e04925f07e",
                    "rifle": "assets/wardrobe/armor/br3/male/idle-front.png?v=0db8c33c4c20"
                },
                "female": {
                    "idle": "assets/wardrobe/armor/br3/female/idle-front.png?v=1dd5e1c699fe",
                    "melee": "assets/wardrobe/armor/br3/female/melee-front.png?v=1a3209d50004",
                    "rifle": "assets/wardrobe/armor/br3/female/idle-front.png?v=1dd5e1c699fe"
                }
            },
            "thumbnail": "assets/wardrobe/armor/br3/thumbnail.webp?v=b567fb2819c2"
        },
        "5": {
            "variants": {
                "male": {
                    "idle": "assets/wardrobe/armor/br5/male.png?v=0ae2b089638d",
                    "melee": "assets/wardrobe/armor/br5/male.png?v=0ae2b089638d",
                    "rifle": "assets/wardrobe/armor/br5/male.png?v=0ae2b089638d"
                },
                "female": {
                    "idle": "assets/wardrobe/armor/br5/female.png?v=ebd70724df6d",
                    "melee": "assets/wardrobe/armor/br5/female.png?v=ebd70724df6d",
                    "rifle": "assets/wardrobe/armor/br5/female.png?v=ebd70724df6d"
                }
            },
            "thumbnail": "assets/wardrobe/armor/br5/thumbnail.webp?v=b3ea9f2f6a01"
        }
    };
    const armKeepByLevel = {
        "2": {
            "bare": {
                "male": "assets/wardrobe/armor/br2/male-idle-bare-keep.png?v=1cb21525a27c",
                "female": "assets/wardrobe/armor/br2/female-idle-bare-keep.png?v=b9f59d5371ea"
            },
            "shirt": {
                "male": "assets/wardrobe/armor/br2/male-idle-shirt-keep.png?v=615c277918f6",
                "female": "assets/wardrobe/armor/br2/female-idle-shirt-keep.png?v=15df7160e9d6"
            }
        },
        "3": {
            "bare": {
                "male": "assets/wardrobe/armor/br3/male-idle-bare-keep.png?v=6a0555008f98",
                "female": "assets/wardrobe/armor/br3/female-idle-bare-keep.png?v=d35ac61ac068"
            },
            "shirt": {
                "male": "assets/wardrobe/armor/br3/male-idle-shirt-keep.png?v=70aee7413c30",
                "female": "assets/wardrobe/armor/br3/female-idle-shirt-keep.png?v=f1dbf15fba90"
            }
        }
    };
    const reviewedArmor = PAPER_DOLL_ITEMS.find(item=>item.id==='gear-br1');
    for (const [level, art] of Object.entries(armorArt)) {
        const genderVariants = Object.fromEntries(Object.entries(art.variants).map(([sex,fit])=>[sex,fit.idle]));
        const keep = armKeepByLevel[level];
        PAPER_DOLL_ITEMS.push({
            id:'gear-br'+level, slot:'armor', name:'Бронежилет БР-'+level, icon:'shield',
            description:'Вигляд бронежилета для гардероба.', availableByDefault:true,
            genders:['male','female'], fittedToGender:true, poseAwareClothing:true, poseClothingPart:'armor',
            poseClothingByGender:art.variants, genderVariants, thumbnail:art.thumbnail, placement,
            // Arm ownership belongs to the approved body or sleeve. The front
            // alpha for this vest determines which of those pixels to restore.
            poseClothingArmOwner:keep ? 'br'+level+'-reviewed-20261205' : reviewedArmor.poseClothingArmOwner,
            poseClothingArmSupportByGender:art.variants,
            poseClothingBareForegroundMaskByGender:reviewedArmor.poseClothingBareForegroundMaskByGender,
            poseClothingStaticKeepMaskByTop:keep
                ? {'@bare':keep.bare, '@legacy':keep.bare, 'patient-pajama-top':keep.shirt}
                : reviewedArmor.poseClothingStaticKeepMaskByTop,
            artApproval:'registered-20261205'
        });
    }
    PAPER_DOLL_ITEMS.push({
        id:'gear-olive-sneakers', slot:'footwear', name:'Кросівки',
        description:'Закрите повсякденне взуття.', icon:'card',
        genders:['male','female'], availableByDefault:true, fittedToGender:true,
        poseAwareClothing:true, poseClothingPart:'footwear',
        poseClothingByGender:Object.fromEntries(['male','female'].map(g=>[g,poses(sneakerArt[g].front)])),
        poseClothingMaskByGender:Object.fromEntries(['male','female'].map(g=>[g,poses(sneakerArt[g].mask)])),
        genderVariants:Object.fromEntries(['male','female'].map(g=>[g,sneakerArt[g].front])),
        thumbnailByGender:Object.fromEntries(['male','female'].map(g=>[g,sneakerArt[g].thumbnail])),
        placement, renderOrder:0.5, artApproval:'registered-20261205'
    });
})();
