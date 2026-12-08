// Exact equipment art only. Inventory records remain the sole source of protection.
// BR5 remains available to existing holders; this catalog adds no merchant offer.
PAPER_DOLL_ITEMS.push(...[
    {
        "id": "gear-helmet-br3",
        "slot": "headwear",
        "name": "Шолом БР-3",
        "icon": "helmet",
        "description": "Вигляд доступний для примірки. Бойовий захист дає шолом з інвентарю.",
        "availableByDefault": true,
        "inventoryName": "Шолом БР-3",
        "inventoryCategory": "helmet",
        "allowPatientAppearance": true,
        "genders": [
            "male",
            "female"
        ],
        "fittedToGender": true,
        "headwearKind": "helmet",
        "coversHair": true,
        "genderVariants": {
            "male": "assets/wardrobe/headwear/helmets/br3/male.png?v=909b74bb1919",
            "female": "assets/wardrobe/headwear/helmets/br3/female.png?v=c6424b30735e"
        },
        "thumbnail": "assets/wardrobe/headwear/helmets/br3/thumbnail.webp?v=0d44c22da767",
        "placement": {
            "x": 0,
            "y": 0,
            "width": 941,
            "height": 1672
        },
        "renderOrder": 20,
        "artApproval": "approved-20261205"
    },
    {
        "id": "gear-helmet-br6",
        "slot": "headwear",
        "name": "Шолом БР-6",
        "icon": "helmet",
        "description": "Вигляд доступний для примірки. Бойовий захист дає шолом з інвентарю.",
        "availableByDefault": true,
        "inventoryName": "Шолом БР-6",
        "inventoryCategory": "helmet",
        "allowPatientAppearance": true,
        "genders": [
            "male",
            "female"
        ],
        "fittedToGender": true,
        "headwearKind": "helmet",
        "coversHair": true,
        "genderVariants": {
            "male": "assets/wardrobe/headwear/helmets/br6/male.png?v=0617c18dfd63",
            "female": "assets/wardrobe/headwear/helmets/br6/female.png?v=3be57de46093"
        },
        "thumbnail": "assets/wardrobe/headwear/helmets/br6/thumbnail.webp?v=c1cb331b34fc",
        "placement": {
            "x": 0,
            "y": 0,
            "width": 941,
            "height": 1672
        },
        "renderOrder": 20,
        "artApproval": "approved-20261205"
    },
    {
        "id": "gear-br2",
        "slot": "armor",
        "name": "Бронежилет БР-2",
        "icon": "shield",
        "inventoryName": "Бронежилет БР-2",
        "inventoryCategory": "armor",
        "description": "Бронежилет зі складу спорядження.",
        "availableByDefault": false,
        "genders": [
            "male",
            "female"
        ],
        "fittedToGender": true,
        "poseAwareClothing": true,
        "poseClothingPart": "armor",
        "poseClothingByGender": {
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
        "genderVariants": {
            "male": "assets/wardrobe/armor/br2/male/idle-front.png?v=2885d0aa9a3e",
            "female": "assets/wardrobe/armor/br2/female/idle-front.png?v=8387f2ada534"
        },
        "thumbnail": "assets/wardrobe/armor/br2/thumbnail.webp?v=ab49a04a0b98",
        "placement": {
            "x": 0,
            "y": 0,
            "width": 941,
            "height": 1672
        },
        "poseClothingArmOwner": "br2-reviewed-20261205",
        "poseClothingArmSupportByGender": {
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
        "poseClothingBareForegroundMaskByGender": {
            "female": {
                "rifle": "assets/wardrobe/clothing/patient/pajamas/female/foreground-hands-rifle.webp?v=803bb04b11cd"
            }
        },
        "poseClothingStaticKeepMaskByTop": {
            "@bare": {
                "male": "assets/wardrobe/armor/br2/male-idle-bare-keep.png?v=1cb21525a27c",
                "female": "assets/wardrobe/armor/br2/female-idle-bare-keep.png?v=b9f59d5371ea"
            },
            "@legacy": {
                "male": "assets/wardrobe/armor/br2/male-idle-bare-keep.png?v=1cb21525a27c",
                "female": "assets/wardrobe/armor/br2/female-idle-bare-keep.png?v=b9f59d5371ea"
            },
            "patient-pajama-top": {
                "male": "assets/wardrobe/armor/br2/male-idle-shirt-keep.png?v=615c277918f6",
                "female": "assets/wardrobe/armor/br2/female-idle-shirt-keep.png?v=15df7160e9d6"
            }
        },
        "artApproval": "registered-20261205"
    },
    {
        "id": "gear-br3",
        "slot": "armor",
        "name": "Бронежилет БР-3",
        "icon": "shield",
        "inventoryName": "Бронежилет БР-3",
        "inventoryCategory": "armor",
        "description": "Бронежилет зі складу спорядження.",
        "availableByDefault": false,
        "genders": [
            "male",
            "female"
        ],
        "fittedToGender": true,
        "poseAwareClothing": true,
        "poseClothingPart": "armor",
        "poseClothingByGender": {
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
        "genderVariants": {
            "male": "assets/wardrobe/armor/br3/male/idle-front.png?v=3962e45e9fe3",
            "female": "assets/wardrobe/armor/br3/female/idle-front.png?v=1dd5e1c699fe"
        },
        "thumbnail": "assets/wardrobe/armor/br3/thumbnail.webp?v=b567fb2819c2",
        "placement": {
            "x": 0,
            "y": 0,
            "width": 941,
            "height": 1672
        },
        "poseClothingArmOwner": "br3-reviewed-20261205",
        "poseClothingArmSupportByGender": {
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
        "poseClothingBareForegroundMaskByGender": {
            "female": {
                "rifle": "assets/wardrobe/clothing/patient/pajamas/female/foreground-hands-rifle.webp?v=803bb04b11cd"
            }
        },
        "poseClothingStaticKeepMaskByTop": {
            "@bare": {
                "male": "assets/wardrobe/armor/br3/male-idle-bare-keep.png?v=6a0555008f98",
                "female": "assets/wardrobe/armor/br3/female-idle-bare-keep.png?v=d35ac61ac068"
            },
            "@legacy": {
                "male": "assets/wardrobe/armor/br3/male-idle-bare-keep.png?v=6a0555008f98",
                "female": "assets/wardrobe/armor/br3/female-idle-bare-keep.png?v=d35ac61ac068"
            },
            "patient-pajama-top": {
                "male": "assets/wardrobe/armor/br3/male-idle-shirt-keep.png?v=7ec825589e25",
                "female": "assets/wardrobe/armor/br3/female-idle-shirt-keep.png?v=1ab2afba30d6"
            }
        },
        "artApproval": "registered-20261205"
    },
    {
        "id": "gear-br5",
        "slot": "armor",
        "name": "Бронежилет БР-5",
        "icon": "shield",
        "inventoryName": "Бронежилет БР-5",
        "inventoryCategory": "armor",
        "description": "Бронежилет зі складу спорядження.",
        "availableByDefault": false,
        "genders": [
            "male",
            "female"
        ],
        "fittedToGender": true,
        "poseAwareClothing": true,
        "poseClothingPart": "armor",
        "poseClothingByGender": {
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
        "genderVariants": {
            "male": "assets/wardrobe/armor/br5/male.png?v=0ae2b089638d",
            "female": "assets/wardrobe/armor/br5/female.png?v=ebd70724df6d"
        },
        "thumbnail": "assets/wardrobe/armor/br5/thumbnail.webp?v=b3ea9f2f6a01",
        "placement": {
            "x": 0,
            "y": 0,
            "width": 941,
            "height": 1672
        },
        "poseClothingArmOwner": "br1-reviewed-20261123",
        "poseClothingArmSupportByGender": {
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
        "poseClothingBareForegroundMaskByGender": {
            "female": {
                "rifle": "assets/wardrobe/clothing/patient/pajamas/female/foreground-hands-rifle.webp?v=803bb04b11cd"
            }
        },
        "poseClothingStaticKeepMaskByTop": {
            "@bare": {
                "male": "assets/wardrobe/armor/br1/male-idle-bare-keep.png?v=17a3f0d268ea",
                "female": "assets/wardrobe/armor/br1/female-idle-bare-keep.png?v=f02a1a90c6f1"
            },
            "patient-pajama-top": {
                "male": "assets/wardrobe/armor/br1/male-idle-shirt-keep.png?v=540fa90516a8",
                "female": "assets/wardrobe/armor/br1/female-idle-shirt-keep.png?v=b68ecd6b26d2"
            },
            "@legacy": {
                "male": "assets/wardrobe/armor/br1/male-idle-bare-keep.png?v=17a3f0d268ea",
                "female": "assets/wardrobe/armor/br1/female-idle-bare-keep.png?v=f02a1a90c6f1"
            }
        },
        "artApproval": "registered-20261205",
        "poseClothingRifleCuffOwnership": true
    }
]);
