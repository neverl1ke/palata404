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
    for (const level of [3,4,5,6,7]) {
        const name = 'Шолом БР-'+level;
        const tradeable = level === 3 || level === 6;
        PAPER_DOLL_ITEMS.push({
            id:'gear-helmet-br'+level, slot:'headwear', name, icon:'helmet',
            description:tradeable
                ? 'Вигляд доступний для примірки. Бойовий захист дає шолом з інвентарю.'
                : 'Окремий головний убір для комплекту спорядження.',
            availableByDefault:true,
            ...(tradeable ? {inventoryName:name, inventoryCategory:'helmet', allowPatientAppearance:true} : {}),
            ...helmetLayers(level)
        });
    }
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
                    "idle": "assets/wardrobe/armor/br3/male/idle-front.png?v=3962e45e9fe3",
                    "melee": "assets/wardrobe/armor/br3/male/melee-front.png?v=d0e04925f07e",
                    "rifle": "assets/wardrobe/armor/br3/male/idle-front.png?v=3962e45e9fe3"
                },
                "female": {
                    "idle": "assets/wardrobe/armor/br3/female/idle-front.png?v=1dd5e1c699fe",
                    "melee": "assets/wardrobe/armor/br3/female/melee-front.png?v=3e2f25f4df0a",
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
                "male": "assets/wardrobe/armor/br3/male-idle-shirt-keep.png?v=7ec825589e25",
                "female": "assets/wardrobe/armor/br3/female-idle-shirt-keep.png?v=1ab2afba30d6"
            }
        }
    };
    const reviewedArmor = PAPER_DOLL_ITEMS.find(item=>item.id==='gear-br1');
    for (const [level, art] of Object.entries(armorArt)) {
        const genderVariants = Object.fromEntries(Object.entries(art.variants).map(([sex,fit])=>[sex,fit.idle]));
        const keep = armKeepByLevel[level];
        const name = 'Бронежилет БР-'+level;
        PAPER_DOLL_ITEMS.push({
            id:'gear-br'+level, slot:'armor', name, icon:'shield',
            inventoryName:name, inventoryCategory:'armor',
            description:'Вигляд доступний для примірки. Бойовий захист дає бронежилет з інвентарю.', availableByDefault:true,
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

    // The three approved colorways use the same three independent wardrobe slots.
    const colorwayArt = {
        "slate": {
            "male": {
                "shirt": {
                    "idle": "assets/wardrobe/clothing/patient/colorways/slate/male/top-idle.png?v=5e7ad4196811",
                    "melee": "assets/wardrobe/clothing/patient/colorways/slate/male/top-melee.png?v=ea0c928d7099",
                    "rifle": "assets/wardrobe/clothing/patient/colorways/slate/male/top-rifle.png?v=92be5efb7f1e"
                },
                "rifleSleeveOwner": "assets/wardrobe/clothing/patient/colorways/slate/male/rifle-sleeve-owner.png?v=31ce8c8435f7",
                "pants": "assets/wardrobe/clothing/patient/colorways/slate/male/pants.png?v=36c138f38f2d",
                "sneakers": "assets/wardrobe/clothing/patient/colorways/slate/male/footwear.png?v=9c2a613d48f4",
                "thumbnails": {
                    "shirt": "assets/wardrobe/clothing/patient/colorways/slate/male/thumb-shirt.webp?v=44983d8ab0ca",
                    "pants": "assets/wardrobe/clothing/patient/colorways/slate/male/thumb-pants.webp?v=1501a4f0a5c2",
                    "sneakers": "assets/wardrobe/clothing/patient/colorways/slate/male/thumb-sneakers.webp?v=7a5704bfc906"
                }
            },
            "female": {
                "shirt": {
                    "idle": "assets/wardrobe/clothing/patient/colorways/slate/female/top-idle.png?v=e15fa39214d3",
                    "melee": "assets/wardrobe/clothing/patient/colorways/slate/female/top-melee.png?v=1ec29a6d0d98",
                    "rifle": "assets/wardrobe/clothing/patient/colorways/slate/female/top-rifle.png?v=44feaed888a4"
                },
                "pants": "assets/wardrobe/clothing/patient/colorways/slate/female/pants.png?v=33fc38c9e705",
                "sneakers": "assets/wardrobe/clothing/patient/colorways/slate/female/footwear.png?v=52efee8068fe",
                "thumbnails": {
                    "shirt": "assets/wardrobe/clothing/patient/colorways/slate/female/thumb-shirt.webp?v=e2e78867bcb4",
                    "pants": "assets/wardrobe/clothing/patient/colorways/slate/female/thumb-pants.webp?v=24c54a07c814",
                    "sneakers": "assets/wardrobe/clothing/patient/colorways/slate/female/thumb-sneakers.webp?v=3b0332513070"
                }
            }
        },
        "sand": {
            "male": {
                "shirt": {
                    "idle": "assets/wardrobe/clothing/patient/colorways/sand/male/top-idle.png?v=45e604490599",
                    "melee": "assets/wardrobe/clothing/patient/colorways/sand/male/top-melee.png?v=d6bd797525b8",
                    "rifle": "assets/wardrobe/clothing/patient/colorways/sand/male/top-rifle.png?v=a8207071ec57"
                },
                "rifleSleeveOwner": "assets/wardrobe/clothing/patient/colorways/sand/male/rifle-sleeve-owner.png?v=8736b852f778",
                "pants": "assets/wardrobe/clothing/patient/colorways/sand/male/pants.png?v=2efa4d96174b",
                "sneakers": "assets/wardrobe/clothing/patient/colorways/sand/male/footwear.png?v=dc24e7ade1a3",
                "thumbnails": {
                    "shirt": "assets/wardrobe/clothing/patient/colorways/sand/male/thumb-shirt.webp?v=a69168df62d7",
                    "pants": "assets/wardrobe/clothing/patient/colorways/sand/male/thumb-pants.webp?v=db52191b0839",
                    "sneakers": "assets/wardrobe/clothing/patient/colorways/sand/male/thumb-sneakers.webp?v=b6be38cf8014"
                }
            },
            "female": {
                "shirt": {
                    "idle": "assets/wardrobe/clothing/patient/colorways/sand/female/top-idle.png?v=b5fdcb5f5bb2",
                    "melee": "assets/wardrobe/clothing/patient/colorways/sand/female/top-melee.png?v=b0d1b4fb7a27",
                    "rifle": "assets/wardrobe/clothing/patient/colorways/sand/female/top-rifle.png?v=78a66a0e7e2c"
                },
                "pants": "assets/wardrobe/clothing/patient/colorways/sand/female/pants.png?v=94118b14f7ca",
                "sneakers": "assets/wardrobe/clothing/patient/colorways/sand/female/footwear.png?v=e8b328f898d2",
                "thumbnails": {
                    "shirt": "assets/wardrobe/clothing/patient/colorways/sand/female/thumb-shirt.webp?v=f904371ca2d0",
                    "pants": "assets/wardrobe/clothing/patient/colorways/sand/female/thumb-pants.webp?v=f03722b2eb41",
                    "sneakers": "assets/wardrobe/clothing/patient/colorways/sand/female/thumb-sneakers.webp?v=b3258fe4a1dd"
                }
            }
        },
        "burgundy": {
            "male": {
                "shirt": {
                    "idle": "assets/wardrobe/clothing/patient/colorways/burgundy/male/top-idle.png?v=846d91ad92c2",
                    "melee": "assets/wardrobe/clothing/patient/colorways/burgundy/male/top-melee.png?v=c286094bacf9",
                    "rifle": "assets/wardrobe/clothing/patient/colorways/burgundy/male/top-rifle.png?v=d0e6fb878cd1"
                },
                "rifleSleeveOwner": "assets/wardrobe/clothing/patient/colorways/burgundy/male/rifle-sleeve-owner.png?v=ec8dd342e1cf",
                "pants": "assets/wardrobe/clothing/patient/colorways/burgundy/male/pants.png?v=333ee5cc119e",
                "sneakers": "assets/wardrobe/clothing/patient/colorways/burgundy/male/footwear.png?v=0944c479d1a7",
                "thumbnails": {
                    "shirt": "assets/wardrobe/clothing/patient/colorways/burgundy/male/thumb-shirt.webp?v=2ceaab5f5bae",
                    "pants": "assets/wardrobe/clothing/patient/colorways/burgundy/male/thumb-pants.webp?v=7d230e746898",
                    "sneakers": "assets/wardrobe/clothing/patient/colorways/burgundy/male/thumb-sneakers.webp?v=73f33929e151"
                }
            },
            "female": {
                "shirt": {
                    "idle": "assets/wardrobe/clothing/patient/colorways/burgundy/female/top-idle.png?v=0ab429d825d2",
                    "melee": "assets/wardrobe/clothing/patient/colorways/burgundy/female/top-melee.png?v=87da89321083",
                    "rifle": "assets/wardrobe/clothing/patient/colorways/burgundy/female/top-rifle.png?v=1fca546e41cd"
                },
                "pants": "assets/wardrobe/clothing/patient/colorways/burgundy/female/pants.png?v=6b3308c7e7a7",
                "sneakers": "assets/wardrobe/clothing/patient/colorways/burgundy/female/footwear.png?v=0c56b09840b8",
                "thumbnails": {
                    "shirt": "assets/wardrobe/clothing/patient/colorways/burgundy/female/thumb-shirt.webp?v=72a4aae54f01",
                    "pants": "assets/wardrobe/clothing/patient/colorways/burgundy/female/thumb-pants.webp?v=ea366771ea77",
                    "sneakers": "assets/wardrobe/clothing/patient/colorways/burgundy/female/thumb-sneakers.webp?v=fd14cdf10877"
                }
            }
        }
    };
    const colorways = {
        slate: {
            name: 'Сланець',
            shirt: 'Сіро-синя сорочка з графітовими вставками на рукавах.',
            pants: 'Темні штани з бічними вставками й косими швами біля колін.',
            sneakers: 'Сланцевий текстиль, графітові накладки й сіра гумова підошва.'
        },
        sand: {
            name: 'Пісок',
            shirt: 'Піщана сорочка з темнішими рукавами й фактурними манжетами.',
            pants: 'Сіро-коричневі штани зі світлішими вставками біля колін.',
            sneakers: 'Піщане полотно, тютюнова замша та коричнева гумова підошва.'
        },
        burgundy: {
            name: 'Бордо',
            shirt: 'Бордова сорочка з графітовими панелями вздовж рукавів.',
            pants: 'Графітові штани з бордовою строчкою і матовими бічними вставками.',
            sneakers: 'Бордовий текстиль, графітові накладки й темна гумова підошва.'
        }
    };
    const genders = ['male', 'female'];
    const byGender = read => Object.fromEntries(genders.map(gender => [gender, read(gender)]));
    const colorwayFootwearMasks = {
        male: poses('assets/wardrobe/clothing/patient/colorways/male-footwear-mask.png?v=b814da398912'),
        female: poses(sneakerArt.female.mask)
    };
    const rifleHands = PAPER_DOLL_ITEMS.find(item => item.id === 'patient-pajama-top')?.poseClothingForegroundMaskByGender;
    const parts = [
        { key: 'shirt', name: 'Сорочка', slot: 'upperBody', part: 'top' },
        { key: 'pants', name: 'Штани', slot: 'pants', part: 'pants' },
        { key: 'sneakers', name: 'Кросівки', slot: 'footwear', part: 'footwear' }
    ];
    for (const [color, names] of Object.entries(colorways)) {
        const art = colorwayArt[color];
        for (const { key, name, slot, part } of parts) {
            const artwork = byGender(gender => {
                const layer = art[gender][key];
                return key === 'shirt' ? layer : poses(layer);
            });
            const item = {
                id: `gear-${color}-${key}`, slot, name: `${name} «${names.name}»`,
                description: names[key], icon: PAPER_DOLL_SLOTS[slot].icon,
                genders, availableByDefault: true, fittedToGender: true,
                poseAwareClothing: true, poseClothingPart: part, poseClothingByGender: artwork,
                genderVariants: byGender(gender => artwork[gender].idle),
                thumbnailByGender: byGender(gender => art[gender].thumbnails[key]),
                placement, artApproval: 'colorways-20261205'
            };
            if (key === 'sneakers') {
                item.poseClothingMaskByGender = colorwayFootwearMasks;
                item.renderOrder = 0.5;
            }
            if (key === 'shirt') {
                item.poseClothingForegroundMaskByGender = rifleHands;
                item.poseClothingSleeveOwnership = true;
                item.poseClothingSleeveOwnerMaskByGender = { male: { rifle: art.male.rifleSleeveOwner } };
            }
            PAPER_DOLL_ITEMS.push(item);
        }
    }
})();
