// Visual wardrobe only. These entries do not grant inventory or combat bonuses.
const PAPER_DOLL_FRAME = Object.freeze({ width: 941, height: 1672 });
const PAPER_DOLL_FACE_ANCHOR = Object.freeze({ x: 474, y: 32, height: 218 });
const PAPER_DOLL_LAYER_ORDER = Object.freeze([
    'baseBody', 'pants', 'footwear', 'upperBody', 'outerwear', 'armor', 'loadout',
    'gloves', 'back', 'beard', 'hair', 'headwear', 'face', 'weapon', 'accessory'
]);
const PAPER_DOLL_SLOTS = {
    baseBody: { label: 'Базове тіло', elementId: 'layer-body', icon: 'user' },
    headwear: { label: 'Головний убір', elementId: 'layer-headwear', icon: 'helmet' },
    face: { label: 'Обличчя', elementId: 'layer-face', icon: 'eye' },
    beard: { label: 'Борода та вуса', elementId: 'layer-beard', icon: 'user' },
    hair: { label: 'Зачіски', elementId: 'layer-hair', icon: 'user' },
    upperBody: { label: 'Верхній одяг', elementId: 'layer-upper-body', icon: 'shirt' },
    outerwear: { label: 'Зовнішній одяг', elementId: 'layer-outerwear', icon: 'coat' },
    armor: { label: 'Бронежилет', elementId: 'layer-armor', icon: 'shield' },
    loadout: { label: 'Розвантаження', elementId: 'layer-loadout', icon: 'bag' },
    gloves: { label: 'Рукавички', elementId: 'layer-gloves', icon: 'card' },
    pants: { label: 'Штани', elementId: 'layer-pants', icon: 'coat' },
    footwear: { label: 'Взуття', elementId: 'layer-footwear', icon: 'card' },
    back: { label: 'За спиною', elementId: 'layer-back', icon: 'bag' },
    weapon: { label: 'Зброя', elementId: 'layer-weapon', icon: 'swords' },
    accessory: { label: 'Аксесуар', elementId: 'layer-accessory', icon: 'key' }
};
// Hashes of the integrated bodies invalidate previously cached art.
const PAPER_DOLL_BODIES = { male: 'base_male.png?v=b40a31b2', female: 'base_female.png?v=a27b499c' };

// Rendering-only native female head; the approved body and null save choice stay unchanged.
const PAPER_DOLL_NATIVE_HEADS = Object.freeze({
    female: { id: 'native-female-head', slot: 'face', renderOrder: 1, fittedToGender: true,
        genderVariants: { female: 'assets/wardrobe/faces/standardized/female_native_head.png?v=637a5c39' },
        bodyMaskByGender: { female: 'assets/wardrobe/faces/masks/standardized/female_native_body.png?v=ad13fbe5' },
        placementByGender: { female: { x: 0, y: 0, width: 941, height: 1672 } } }
});

// The six retired trial faces stay on disk, but are not catalog entries.
// New approved cosmetics can use the face slot, placement and multipart layers.
const PAPER_DOLL_RETIRED_FACES = new Set(Array.from({ length: 6 }, (_, index) => `face_${index + 1}.png`));
const PAPER_DOLL_TUNIC_IMAGES = Object.freeze({
    male: 'assets/wardrobe/clothing/patient/patient_tunic_male.png?v=b0da3128',
    female: 'assets/wardrobe/clothing/patient/patient_tunic_female.png?v=809fd1e8'
});
const PAPER_DOLL_ITEMS = [
    { id: 'face-asian', slot: 'face', name: 'Азійський тип обличчя', icon: 'user', availableByDefault: true,
        fittedToGender: true, description: 'Варіант голови для обраного базового аватара.',
        // DOM image renderer: above the body (0), below clothing and hair (9).
        renderOrder: 1,
        genderVariants: { male: 'assets/wardrobe/faces/male_asian_head.png?v=eedab3fa', female: 'assets/wardrobe/faces/standardized/female_asian_head.png?v=52c4d4c9' },
        bodyMaskByGender: { male: 'assets/wardrobe/faces/masks/male_asian_body.png?v=d7dceaa5', female: 'assets/wardrobe/faces/masks/standardized/female_asian_body.png?v=3758d982' },
        placementByGender: {
            male: { x: 0, y: 0, width: 941, height: 1672 },
            female: { x: 0, y: 0, width: 941, height: 1672 }
        } },
    { id: 'face-young', slot: 'face', name: 'Молоде обличчя', icon: 'user', availableByDefault: true,
        fittedToGender: true, description: 'Молодий тип обличчя, 18–20 років.',
        // DOM image renderer: above the body (0), below clothing and hair (9).
        renderOrder: 1,
        genderVariants: { male: 'assets/wardrobe/faces/male_young_head.png?v=524934e7', female: 'assets/wardrobe/faces/female_young_head.png?v=d7e2c1da' },
        bodyMaskByGender: { male: 'assets/wardrobe/faces/masks/male_young_body.png?v=78232454', female: 'assets/wardrobe/faces/masks/female_young_body.png?v=261962e4' },
        placementByGender: {
            male: { x: 0, y: 0, width: 941, height: 1672 },
            female: { x: 0, y: 0, width: 941, height: 1672 }
        } },
    { id: 'face-exhausted', slot: 'face', name: 'Виснажене обличчя', icon: 'user', availableByDefault: true,
        fittedToGender: true, description: 'Виснажений, тривожний тип обличчя.',
        // DOM image renderer: above the body (0), below clothing and hair (9).
        renderOrder: 1,
        genderVariants: { male: 'assets/wardrobe/faces/male_exhausted_head.png?v=b9585100', female: 'assets/wardrobe/faces/standardized/female_exhausted_head.png?v=ce67809c' },
        bodyMaskByGender: { male: 'assets/wardrobe/faces/masks/male_exhausted_body.png?v=c68b5fb0', female: 'assets/wardrobe/faces/masks/standardized/female_exhausted_body.png?v=afd339da' },
        placementByGender: {
            male: { x: 0, y: 0, width: 941, height: 1672 },
            female: { x: 0, y: 0, width: 941, height: 1672 }
        } },
    { id: 'face-elder', slot: 'face', name: 'Старше обличчя', icon: 'user', availableByDefault: true,
        fittedToGender: true, description: 'Старший тип обличчя, 60+ років.',
        // DOM image renderer: above the body (0), below clothing and hair (9).
        renderOrder: 1,
        genderVariants: { male: 'assets/wardrobe/faces/male_elder_head.png?v=bb0d89be', female: 'assets/wardrobe/faces/standardized/female_elder_head.png?v=87261a6b' },
        bodyMaskByGender: { male: 'assets/wardrobe/faces/masks/male_elder_body.png?v=97381503', female: 'assets/wardrobe/faces/masks/standardized/female_elder_body.png?v=b4ed9fbc' },
        placementByGender: {
            male: { x: 0, y: 0, width: 941, height: 1672 },
            female: { x: 0, y: 0, width: 941, height: 1672 }
        } },
    { id: 'face-alternative', slot: 'face', name: 'Нове обличчя', icon: 'user', availableByDefault: true,
        fittedToGender: true, description: 'Новий затверджений варіант обличчя для обраної статі.', renderOrder: 1,
        genderVariants: { male: 'assets/wardrobe/faces/male_alternative_head.png?v=82a9642a', female: 'assets/wardrobe/faces/standardized/female_alternative_head.png?v=196abd67' },
        bodyMaskByGender: { male: 'assets/wardrobe/faces/masks/male_alternative_body.png?v=98c9826b', female: 'assets/wardrobe/faces/masks/standardized/female_alternative_body.png?v=20760cdf' },
        placementByGender: {
            male: { x: 0, y: 0, width: 941, height: 1672 },
            female: { x: 0, y: 0, width: 941, height: 1672 }
        } },
    { id: 'face-ginger-soft', slot: 'face', name: 'Світле ніжне обличчя', icon: 'user', availableByDefault: true,
        genders: ['female'], fittedToGender: true, description: 'Світлий жіночий портрет із ніжними рисами.', renderOrder: 1,
        genderVariants: { female: 'assets/wardrobe/faces/approved-female-corrections/f07.png?v=9dd9bb07' },
        bodyMaskByGender: { female: 'assets/wardrobe/faces/masks/standardized/female_ginger_soft_body.png?v=305568ba' },
        placementByGender: { female: { x: 0, y: 0, width: 941, height: 1672 } } },
    { id: 'face-goth-septum', slot: 'face', name: 'Готичне обличчя із септумом', icon: 'user', availableByDefault: true,
        genders: ['female'], fittedToGender: true, description: 'Жіночий портрет із готичним макіяжем і септумом.', renderOrder: 1,
        genderVariants: { female: 'assets/wardrobe/faces/standardized/female_goth_septum_head.png?v=5bf67cbf' },
        bodyMaskByGender: { female: 'assets/wardrobe/faces/masks/standardized/female_goth_septum_body.png?v=85fc7166' },
        placementByGender: { female: { x: 0, y: 0, width: 941, height: 1672 } } },
    { id: 'face-goth-black-lips', slot: 'face', name: 'Готичне обличчя з чорними губами', icon: 'user', availableByDefault: true,
        genders: ['female'], fittedToGender: true, description: 'Жіночий портрет із чорними губами та пірсингом.', renderOrder: 1,
        genderVariants: { female: 'assets/wardrobe/faces/standardized/female_goth_black_lips_head.png?v=a66a1beb' },
        bodyMaskByGender: { female: 'assets/wardrobe/faces/masks/standardized/female_goth_black_lips_body.png?v=36289728' },
        placementByGender: { female: { x: 0, y: 0, width: 941, height: 1672 } } },
    { id: 'face-female-new-defined-brows', slot: 'face', name: 'Чіткі брови', icon: 'user', availableByDefault: true,
        genders: ['female'], fittedToGender: true, description: 'Новий жіночий портрет із наданого комплекту.', renderOrder: 1,
        genderVariants: { female: 'assets/wardrobe/faces/standardized/female_new_defined_brows_head.png?v=a54f63a4' },
        bodyMaskByGender: { female: 'assets/wardrobe/faces/masks/standardized/female_new_defined_brows_body.png?v=190b5a79' },
        placementByGender: { female: { x: 0, y: 0, width: 941, height: 1672 } } },
    { id: 'face-female-new-blue-gaze', slot: 'face', name: 'Блакитний погляд', icon: 'user', availableByDefault: true,
        genders: ['female'], fittedToGender: true, description: 'Новий жіночий портрет із наданого комплекту.', renderOrder: 1,
        genderVariants: { female: 'assets/wardrobe/faces/standardized/female_new_blue_gaze_head.png?v=f8e73361' },
        bodyMaskByGender: { female: 'assets/wardrobe/faces/masks/standardized/female_new_blue_gaze_body.png?v=677c5e54' },
        placementByGender: { female: { x: 0, y: 0, width: 941, height: 1672 } } },
    { id: 'face-female-new-freckled', slot: 'face', name: 'Веснянки', icon: 'user', availableByDefault: true,
        genders: ['female'], fittedToGender: true, description: 'Новий жіночий портрет із наданого комплекту.', renderOrder: 1,
        genderVariants: { female: 'assets/wardrobe/faces/standardized/female_new_freckled_head.png?v=de5cbf25' },
        bodyMaskByGender: { female: 'assets/wardrobe/faces/masks/standardized/female_new_freckled_body.png?v=c3c9d8fc' },
        placementByGender: { female: { x: 0, y: 0, width: 941, height: 1672 } } },
    { id: 'face-female-new-light-eyes', slot: 'face', name: 'Світлі очі', icon: 'user', availableByDefault: true,
        genders: ['female'], fittedToGender: true, description: 'Новий жіночий портрет із наданого комплекту.', renderOrder: 1,
        genderVariants: { female: 'assets/wardrobe/faces/approved-female-corrections/f14.png?v=ced91667' },
        bodyMaskByGender: { female: 'assets/wardrobe/faces/masks/standardized/female_new_light_eyes_body.png?v=581b479d' },
        placementByGender: { female: { x: 0, y: 0, width: 941, height: 1672 } } },
    { id: 'face-female-new-pierced', slot: 'face', name: 'Обличчя з пірсингом', icon: 'user', availableByDefault: true,
        genders: ['female'], fittedToGender: true, description: 'Новий жіночий портрет із наданого комплекту.', renderOrder: 1,
        genderVariants: { female: 'assets/wardrobe/faces/standardized/female_new_pierced_head.png?v=d4eaac3f' },
        bodyMaskByGender: { female: 'assets/wardrobe/faces/masks/standardized/female_new_pierced_body.png?v=ae9ea9ef' },
        placementByGender: { female: { x: 0, y: 0, width: 941, height: 1672 } } },
    { id: 'face-female-new-soft-gaze', slot: 'face', name: 'М’який погляд', icon: 'user', availableByDefault: true,
        genders: ['female'], fittedToGender: true, description: 'Новий жіночий портрет із наданого комплекту.', renderOrder: 1,
        genderVariants: { female: 'assets/wardrobe/faces/standardized/female_new_soft_gaze_head.png?v=244a08d9' },
        bodyMaskByGender: { female: 'assets/wardrobe/faces/masks/standardized/female_new_soft_gaze_body.png?v=626f6476' },
        placementByGender: { female: { x: 0, y: 0, width: 941, height: 1672 } } },
    { id: 'face-female-new-almond-eyes', slot: 'face', name: 'Мигдалеподібні очі', icon: 'user', availableByDefault: true,
        genders: ['female'], fittedToGender: true, description: 'Новий жіночий портрет із наданого комплекту.', renderOrder: 1,
        genderVariants: { female: 'assets/wardrobe/faces/approved-female-corrections/f17.png?v=935d8399' },
        bodyMaskByGender: { female: 'assets/wardrobe/faces/masks/standardized/female_new_almond_eyes_body.png?v=905daa9b' },
        placementByGender: { female: { x: 0, y: 0, width: 941, height: 1672 } } },
    { id: 'face-male-goth-pierced', slot: 'face', name: 'Готичне обличчя з пірсингом', icon: 'user', availableByDefault: true,
        genders: ['male'], fittedToGender: true, description: 'Чоловічий портрет із погодженого комплекту.', renderOrder: 1,
        genderVariants: { male: 'assets/wardrobe/faces/male_goth_pierced_head.png?v=88db1cc9' },
        bodyMaskByGender: { male: 'assets/wardrobe/faces/masks/male_goth_pierced_body.png?v=273804ef' },
        placementByGender: { male: { x: 0, y: 0, width: 941, height: 1672 } } },
    { id: 'face-male-freckled', slot: 'face', name: 'Обличчя з веснянками', icon: 'user', availableByDefault: true,
        genders: ['male'], fittedToGender: true, description: 'Чоловічий портрет із погодженого комплекту.', renderOrder: 1,
        genderVariants: { male: 'assets/wardrobe/faces/male_freckled_head.png?v=6154c483' },
        bodyMaskByGender: { male: 'assets/wardrobe/faces/masks/male_freckled_body.png?v=48d0d1b4' },
        placementByGender: { male: { x: 0, y: 0, width: 941, height: 1672 } } },
    { id: 'face-male-blue-eyes', slot: 'face', name: 'Світлооке обличчя', icon: 'user', availableByDefault: true,
        genders: ['male'], fittedToGender: true, description: 'Чоловічий портрет із погодженого комплекту.', renderOrder: 1,
        genderVariants: { male: 'assets/wardrobe/faces/male_blue_eyes_head.png?v=06898e53' },
        bodyMaskByGender: { male: 'assets/wardrobe/faces/masks/male_blue_eyes_body.png?v=df217f58' },
        placementByGender: { male: { x: 0, y: 0, width: 941, height: 1672 } } },
    { id: 'face-male-new-neutral', slot: 'face', name: 'Спокійний погляд', icon: 'user', availableByDefault: true,
        genders: ['male'], fittedToGender: true, renderOrder: 1,
        genderVariants: { male: 'assets/wardrobe/faces/male-approved-seven/head-01.png?v=d2a03c31' },
        bodyMaskByGender: { male: 'assets/wardrobe/faces/male-approved-seven/masks/body-01.png?v=17e38dd2' },
        placementByGender: { male: { x: 0, y: 0, width: 941, height: 1672 } } },
    { id: 'face-male-new-almond', slot: 'face', name: 'Мигдалеподібні очі — чоловіче', icon: 'user', availableByDefault: true,
        genders: ['male'], fittedToGender: true, renderOrder: 1,
        genderVariants: { male: 'assets/wardrobe/faces/male-approved-seven/head-02.png?v=8c2d64e4' },
        bodyMaskByGender: { male: 'assets/wardrobe/faces/male-approved-seven/masks/body-02.png?v=17e38dd2' },
        placementByGender: { male: { x: 0, y: 0, width: 941, height: 1672 } } },
    { id: 'face-male-new-defined', slot: 'face', name: 'Чіткі чоловічі риси', icon: 'user', availableByDefault: true,
        genders: ['male'], fittedToGender: true, renderOrder: 1,
        genderVariants: { male: 'assets/wardrobe/faces/male-approved-seven/head-03.png?v=cb9713db' },
        bodyMaskByGender: { male: 'assets/wardrobe/faces/male-approved-seven/masks/body-03.png?v=17e38dd2' },
        placementByGender: { male: { x: 0, y: 0, width: 941, height: 1672 } } },
    { id: 'face-male-new-youthful', slot: 'face', name: 'Молоді м’які риси', icon: 'user', availableByDefault: true,
        genders: ['male'], fittedToGender: true, renderOrder: 1,
        genderVariants: { male: 'assets/wardrobe/faces/male-approved-seven/head-04.png?v=aea49f61' },
        bodyMaskByGender: { male: 'assets/wardrobe/faces/male-approved-seven/masks/body-04.png?v=17e38dd2' },
        placementByGender: { male: { x: 0, y: 0, width: 941, height: 1672 } } },
    { id: 'face-male-new-mature', slot: 'face', name: 'Вікові чоловічі риси', icon: 'user', availableByDefault: true,
        genders: ['male'], fittedToGender: true, renderOrder: 1,
        genderVariants: { male: 'assets/wardrobe/faces/male-approved-seven/head-05.png?v=0139231f' },
        bodyMaskByGender: { male: 'assets/wardrobe/faces/male-approved-seven/masks/body-05.png?v=17e38dd2' },
        placementByGender: { male: { x: 0, y: 0, width: 941, height: 1672 } } },
    { id: 'face-male-new-freckled-pierced', slot: 'face', name: 'Веснянки та пірсинг брови', icon: 'user', availableByDefault: true,
        genders: ['male'], fittedToGender: true, renderOrder: 1,
        genderVariants: { male: 'assets/wardrobe/faces/male-approved-seven/head-06.png?v=4ea19b12' },
        bodyMaskByGender: { male: 'assets/wardrobe/faces/male-approved-seven/masks/body-06.png?v=17e38dd2' },
        placementByGender: { male: { x: 0, y: 0, width: 941, height: 1672 } } },
    { id: 'face-male-new-stern', slot: 'face', name: 'Суворий погляд', icon: 'user', availableByDefault: true,
        genders: ['male'], fittedToGender: true, renderOrder: 1,
        genderVariants: { male: 'assets/wardrobe/faces/male-approved-seven/head-07.png?v=54896d95' },
        bodyMaskByGender: { male: 'assets/wardrobe/faces/male-approved-seven/masks/body-07.png?v=17e38dd2' },
        placementByGender: { male: { x: 0, y: 0, width: 941, height: 1672 } } },
    { id: 'hair-none', slot: 'hair', name: 'Без зачіски', icon: 'user', availableByDefault: true,
        noImageRequired: true, description: 'Початковий вигляд затвердженого аватара без накладки волосся.' },
    // Five independently removable female hairstyles, registered on the shared head template.
    { id: 'hair-f5-pixie', slot: 'hair', name: 'Коротка піксі', icon: 'user', availableByDefault: true,
        genders: ['female'], fittedToGender: true, renderOrder: 9,
        genderVariants: { female: 'assets/wardrobe/hair/female-five/pixie.png?v=2a7a0356' },
        placementByGender: { female: { x: 0, y: 0, width: 941, height: 1672 } } },
    { id: 'hair-f5-jaw-bob', slot: 'hair', name: 'Каре до щелепи', icon: 'user', availableByDefault: true,
        genders: ['female'], fittedToGender: true, renderOrder: 9,
        genderVariants: { female: 'assets/wardrobe/hair/female-five/jaw-bob.png?v=43462409' },
        placementByGender: { female: { x: 0, y: 0, width: 941, height: 1672 } } },
    { id: 'hair-f5-braided-updo', slot: 'hair', name: 'Зібрана коса', icon: 'user', availableByDefault: true,
        genders: ['female'], fittedToGender: true, renderOrder: 9,
        genderVariants: { female: 'assets/wardrobe/hair/female-five/braided-updo.png?v=6cda953f' },
        placementByGender: { female: { x: 0, y: 0, width: 941, height: 1672 } } },
    { id: 'hair-bob-bangs', slot: 'hair', name: 'Каре з чубчиком', icon: 'user', availableByDefault: true,
        genders: ['female'], fittedToGender: true, description: 'Каштанове жіноче каре з чубчиком.',
        genderVariants: { female: 'assets/wardrobe/hair/unisex_bob_bangs.png?v=0293b69f' },
        placementByGender: {
            female: { x: 365.9, y: -59.9, width: 216.43, height: 384.56 }
        } },
    { id: 'hair-messy', slot: 'hair', name: 'Розкуйовджена зачіска', icon: 'user', availableByDefault: true,
        fittedToGender: true, description: 'Розкуйовджене волосся з першого комплекту зачісок.',
        genderVariants: { male: 'assets/wardrobe/hair/male_messy_hair.png?v=4e890f4b', female: 'assets/wardrobe/hair/female_messy_hair.png?v=fe47846c' },
        placementByGender: {
            male: { x: 364.082398407408, y: -29.293952, width: 209.373552192592, height: 256.9470636, stretchX: true },
            female: { x: 343, y: -5, width: 246.84, height: 308.44 }
        } },
    { id: 'hair-bob', slot: 'hair', name: 'Каре до підборіддя', icon: 'user', availableByDefault: true,
        fittedToGender: true, description: 'Каре до підборіддя з першого комплекту зачісок.',
        genderVariants: { male: 'assets/wardrobe/hair/male_chin_length_bob.png?v=978335df', female: 'assets/wardrobe/hair/female_chin_length_bob.png?v=b8f42959' },
        placementByGender: {
            male: { x: 352.60516025, y: 14.4574795, width: 236.60111475, height: 236.60111475 },
            female: { x: 344.8386675, y: 6.7274324, width: 246.2881707, height: 246.2881707 }
        } },
    { id: 'hair-double-buns', slot: 'hair', name: 'Два бокові пучки з локонами', icon: 'user', availableByDefault: true,
        fittedToGender: true, description: 'Два бокові пучки з локонами з першого комплекту зачісок.',
        genderVariants: { male: 'assets/wardrobe/hair/male_double_buns.png?v=5b2aae59', female: 'assets/wardrobe/hair/female_double_buns.png?v=6290b9c9' },
        placementByGender: {
            male: { x: 317.05, y: 4.5, width: 304.722, height: 304.722 },
            female: { x: 315.058, y: -0.896, width: 306.87888, height: 306.87888 }
        } },
    { id: 'hair-classic-short', slot: 'hair', name: 'Класична коротка стрижка', icon: 'user', availableByDefault: true,
        fittedToGender: true, description: 'Затверджена зачіска з другого комплекту.',
        genderVariants: { male: 'assets/wardrobe/hair/classic_short_unisex_style_A.png?v=1ddab573', female: 'assets/wardrobe/hair/classic_short_unisex_style_A.png?v=1ddab573' },
        placementByGender: {
            male: { x: 370.5, y: 0, width: 200.64, height: 200.64 },
            female: { x: 372.5, y: -5, width: 196.878, height: 196.878 }
        } },
    { id: 'hair-textured-short', slot: 'hair', name: 'Коротка текстурована стрижка', icon: 'user', availableByDefault: true,
        fittedToGender: true, description: 'Затверджена зачіска з другого комплекту.',
        genderVariants: { male: 'assets/wardrobe/hair/classic_short_unisex_style_B.png?v=9ad8b4e1', female: 'assets/wardrobe/hair/classic_short_unisex_style_B.png?v=9ad8b4e1' },
        placementByGender: {
            male: { x: 369.9884556812, y: -7.8760272324, width: 201.8883785688, height: 201.8883785688 },
            female: { x: 372.0210235314683, y: -13.885696649022648, width: 201.45305805472074, height: 201.45305805472074 }
        } },
    { id: 'hair-shoulder-length', slot: 'hair', name: 'Волосся до плечей', icon: 'user', availableByDefault: true,
        fittedToGender: true, description: 'Затверджена зачіска з другого комплекту.',
        genderVariants: { male: 'assets/wardrobe/hair/male_medium_shoulder_length.png?v=aa3b097a', female: 'assets/wardrobe/hair/female_medium_shoulder_length.png?v=79b8f5b8' },
        layers: [
            { id: 'rear', genders: ['male'], renderOrder: -1, fittedToGender: true,
                genderVariants: { male: 'assets/wardrobe/hair/male_medium_shoulder_length_rear.png?v=895e676c' },
                colorReference: 'assets/wardrobe/hair/male_medium_shoulder_length.png?v=aa3b097a',
                placementByGender: { male: { x: 0, y: 0, width: 941, height: 1672 } } },
            { id: 'front', renderOrder: 9, fittedToGender: true,
                genderVariants: { male: 'assets/wardrobe/hair/male_medium_shoulder_length.png?v=aa3b097a', female: 'assets/wardrobe/hair/female_medium_shoulder_length.png?v=79b8f5b8' } }
        ],
        placementByGender: {
            male: { x: 330.705600351, y: 21.61907, width: 277.29702, height: 277.29702 },
            female: { x: 319.19278624, y: 13.02804571232, width: 290.59567314624, height: 290.59567314624 }
        } },
    { id: 'hair-m6-mohawk', slot: 'hair', name: 'Ірокез', icon: 'user', availableByDefault: true,
        thumbnailByGender: { male: 'assets/wardrobe/hair/male-six/thumbnails/mohawk.png?v=d571cafb' },
        genders: ['male'], fittedToGender: true, renderOrder: 9,
        genderVariants: { male: 'assets/wardrobe/hair/male-six/mohawk.png?v=05b3bc0b' },
        placementByGender: { male: { x: 0, y: 0, width: 941, height: 1672 } } },
    { id: 'hair-m6-cornrows', slot: 'hair', name: 'Шторки', icon: 'user', availableByDefault: true,
        thumbnailByGender: { male: 'assets/wardrobe/hair/male-six/thumbnails/cornrows.png?v=07195730' },
        genders: ['male'], fittedToGender: true, renderOrder: 9,
        genderVariants: { male: 'assets/wardrobe/hair/male-six/cornrows.png?v=1c70ac7c' },
        placementByGender: { male: { x: 0, y: 0, width: 941, height: 1672 } } },
    { id: 'hair-m6-mullet', slot: 'hair', name: 'Малет', icon: 'user', availableByDefault: true,
        thumbnailByGender: { male: 'assets/wardrobe/hair/male-six/thumbnails/mullet.png?v=5deb9072' },
        genders: ['male'], fittedToGender: true, renderOrder: 9,
        genderVariants: { male: 'assets/wardrobe/hair/male-six/mullet.png?v=eeb452bc' },
        layers: [
            { id: 'rear', genders: ['male'], renderOrder: -1, fittedToGender: true,
                genderVariants: { male: 'assets/wardrobe/hair/male-six/mullet-rear.png?v=0c7bbec5' },
                colorReference: 'assets/wardrobe/hair/male-six/mullet.png?v=eeb452bc', placementByGender: { male: { x: 0, y: 0, width: 941, height: 1672 } } },
            { id: 'front', renderOrder: 9, fittedToGender: true,
                genderVariants: { male: 'assets/wardrobe/hair/male-six/mullet.png?v=eeb452bc' } }
        ],
        placementByGender: { male: { x: 0, y: 0, width: 941, height: 1672 } } },
    { id: 'hair-m6-curly-crop', slot: 'hair', name: 'Короткі кучері', icon: 'user', availableByDefault: true,
        thumbnailByGender: { male: 'assets/wardrobe/hair/male-six/thumbnails/curly-crop.png?v=9d970856' },
        genders: ['male'], fittedToGender: true, renderOrder: 9,
        genderVariants: { male: 'assets/wardrobe/hair/male-six/curly-crop.png?v=ad212bad' },
        layers: [
            { id: 'rear', genders: ['male'], renderOrder: -1, fittedToGender: true,
                genderVariants: { male: 'assets/wardrobe/hair/male-six/curly-crop-rear.png?v=396d1f83' },
                colorReference: 'assets/wardrobe/hair/male-six/curly-crop.png?v=ad212bad',
                placementByGender: { male: { x: 0, y: 0, width: 941, height: 1672 } } },
            { id: 'front', renderOrder: 9, fittedToGender: true,
                genderVariants: { male: 'assets/wardrobe/hair/male-six/curly-crop.png?v=ad212bad' } }
        ],
        placementByGender: { male: { x: 0, y: 0, width: 941, height: 1672 } } },
    { id: 'hair-m6-topknot', slot: 'hair', name: 'Високий вузол', icon: 'user', availableByDefault: true,
        thumbnailByGender: { male: 'assets/wardrobe/hair/male-six/thumbnails/topknot.png?v=1edee922' },
        genders: ['male'], fittedToGender: true, renderOrder: 9,
        genderVariants: { male: 'assets/wardrobe/hair/male-six/topknot.png?v=3304da5c' },
        placementByGender: { male: { x: 0, y: 0, width: 941, height: 1672 } } },
    // Stable sixth appearance id now contains the approved dreadlocks replacement.
    { id: 'hair-m6-asymmetric-fringe', slot: 'hair', name: 'Каштанові дреди', icon: 'user', availableByDefault: true,
        thumbnailByGender: { male: 'assets/wardrobe/hair/male-six/thumbnails/dreadlocks.png?v=442df9aa' },
        genders: ['male'], fittedToGender: true, renderOrder: 9,
        genderVariants: { male: 'assets/wardrobe/hair/male-six/dreadlocks.png?v=1b1cb91d' },
        layers: [
            { id: 'rear', genders: ['male'], renderOrder: -1, fittedToGender: true,
                genderVariants: { male: 'assets/wardrobe/hair/male-six/dreadlocks-rear.png?v=b3b26d32' }, colorReference: 'assets/wardrobe/hair/male-six/dreadlocks.png?v=1b1cb91d',
                placementByGender: { male: { x: 0, y: 0, width: 941, height: 1672 } } },
            { id: 'front', renderOrder: 9, fittedToGender: true,
                genderVariants: { male: 'assets/wardrobe/hair/male-six/dreadlocks.png?v=1b1cb91d' } }
        ],
        placementByGender: { male: { x: 0, y: 0, width: 941, height: 1672 } } },
    // Exact approved native layers; each head retains its own ear/cheek fit.
    {"id":"hair-female-braids","slot":"hair","name":"Дві коси з чубчиком","icon":"user","genders":["female"],"availableByDefault":true,"fittedToGender":true,"renderOrder":9,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F01-braids-front.png?v=6c64b6f8"},"placementByGender":{"female":{"x":0,"y":0,"width":941,"height":1672}},"layers":[{"id":"rear","renderOrder":-1,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F01-braids-rear.png?v=f110f43c"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F01-braids-front.png?v=60222f7b"},{"id":"front","renderOrder":9,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F01-braids-front.png?v=6c64b6f8"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F01-braids-front.png?v=60222f7b"}],"layersByFace":{"female":{"@native":[{"id":"rear","renderOrder":-1,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F01-braids-rear.png?v=f110f43c"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F01-braids-front.png?v=60222f7b"},{"id":"front","renderOrder":9,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F01-braids-front.png?v=6c64b6f8"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F01-braids-front.png?v=60222f7b"}],"face-asian":[{"id":"rear","renderOrder":-1,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F02-braids-rear.png?v=b3ef2775"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F02-braids-front.png?v=ed80a9e7"},{"id":"front","renderOrder":9,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F02-braids-front.png?v=63117abc"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F02-braids-front.png?v=ed80a9e7"}],"face-young":[{"id":"rear","renderOrder":-1,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F03-braids-rear.png?v=100e9706"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F03-braids-front.png?v=ba30145e"},{"id":"front","renderOrder":9,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F03-braids-front.png?v=323173fc"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F03-braids-front.png?v=ba30145e"}],"face-exhausted":[{"id":"rear","renderOrder":-1,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F04-braids-rear.png?v=9e1c41b7"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F04-braids-front.png?v=5a9b231a"},{"id":"front","renderOrder":9,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F04-braids-front.png?v=ef70dde4"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F04-braids-front.png?v=5a9b231a"}],"face-elder":[{"id":"rear","renderOrder":-1,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F05-braids-rear.png?v=562750f3"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F05-braids-front.png?v=4119ebbe"},{"id":"front","renderOrder":9,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F05-braids-front.png?v=473be42e"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F05-braids-front.png?v=4119ebbe"}],"face-alternative":[{"id":"rear","renderOrder":-1,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F06-braids-rear.png?v=d7b0ec01"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F06-braids-front.png?v=9a89a986"},{"id":"front","renderOrder":9,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F06-braids-front.png?v=c3fbca8b"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F06-braids-front.png?v=9a89a986"}],"face-ginger-soft":[{"id":"rear","renderOrder":-1,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F07-braids-rear.png?v=fd75249a"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F07-braids-front.png?v=91236e67"},{"id":"front","renderOrder":9,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F07-braids-front.png?v=778950f9"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F07-braids-front.png?v=91236e67"}],"face-goth-septum":[{"id":"rear","renderOrder":-1,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F08-braids-rear.png?v=310b4130"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F08-braids-front.png?v=cef6c7fe"},{"id":"front","renderOrder":9,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F08-braids-front.png?v=84d5c814"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F08-braids-front.png?v=cef6c7fe"}],"face-goth-black-lips":[{"id":"rear","renderOrder":-1,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F09-braids-rear.png?v=11ff8c10"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F09-braids-front.png?v=2eb674a2"},{"id":"front","renderOrder":9,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F09-braids-front.png?v=7b13a648"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F09-braids-front.png?v=2eb674a2"}],"face-female-new-defined-brows":[{"id":"rear","renderOrder":-1,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F10-braids-rear.png?v=328c6a1d"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F10-braids-front.png?v=59ade20b"},{"id":"front","renderOrder":9,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F10-braids-front.png?v=530abece"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F10-braids-front.png?v=59ade20b"}],"face-female-new-blue-gaze":[{"id":"rear","renderOrder":-1,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F11-braids-rear.png?v=1a8f9a89"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F11-braids-front.png?v=ed80a9e7"},{"id":"front","renderOrder":9,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F11-braids-front.png?v=59053aca"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F11-braids-front.png?v=ed80a9e7"}],"face-female-new-freckled":[{"id":"rear","renderOrder":-1,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F12-braids-rear.png?v=bcfdd6e3"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F12-braids-front.png?v=d345a2a8"},{"id":"front","renderOrder":9,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F12-braids-front.png?v=00cba9ba"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F12-braids-front.png?v=d345a2a8"}],"face-female-new-light-eyes":[{"id":"rear","renderOrder":-1,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F14-braids-rear.png?v=0d856c36"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F14-braids-front.png?v=f220ccdc"},{"id":"front","renderOrder":9,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F14-braids-front.png?v=391879ca"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F14-braids-front.png?v=f220ccdc"}],"face-female-new-pierced":[{"id":"rear","renderOrder":-1,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F15-braids-rear.png?v=3eede61a"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F15-braids-front.png?v=ad097023"},{"id":"front","renderOrder":9,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F15-braids-front.png?v=c41121d5"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F15-braids-front.png?v=ad097023"}],"face-female-new-soft-gaze":[{"id":"rear","renderOrder":-1,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F16-braids-rear.png?v=6b8552f8"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F16-braids-front.png?v=472ae31c"},{"id":"front","renderOrder":9,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F16-braids-front.png?v=46a209bb"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F16-braids-front.png?v=472ae31c"}],"face-female-new-almond-eyes":[{"id":"rear","renderOrder":-1,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F17-braids-rear.png?v=b7936ce4"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F17-braids-front.png?v=d9035e43"},{"id":"front","renderOrder":9,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F17-braids-front.png?v=03ca0262"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F17-braids-front.png?v=d9035e43"}]}}},
    {"id":"hair-female-curls","slot":"hair","name":"Об’ємні кучері","icon":"user","genders":["female"],"availableByDefault":true,"fittedToGender":true,"renderOrder":9,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F01-curls-front.png?v=98a69c76"},"placementByGender":{"female":{"x":0,"y":0,"width":941,"height":1672}},"layers":[{"id":"rear","renderOrder":-1,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F01-curls-rear.png?v=8ce6805d"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F01-curls-front.png?v=9693bd5b"},{"id":"front","renderOrder":9,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F01-curls-front.png?v=98a69c76"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F01-curls-front.png?v=9693bd5b"}],"layersByFace":{"female":{"@native":[{"id":"rear","renderOrder":-1,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F01-curls-rear.png?v=8ce6805d"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F01-curls-front.png?v=9693bd5b"},{"id":"front","renderOrder":9,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F01-curls-front.png?v=98a69c76"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F01-curls-front.png?v=9693bd5b"}],"face-asian":[{"id":"rear","renderOrder":-1,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F02-curls-rear.png?v=d3e1753e"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F02-curls-front.png?v=adfae998"},{"id":"front","renderOrder":9,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F02-curls-front.png?v=499f13b8"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F02-curls-front.png?v=adfae998"}],"face-young":[{"id":"rear","renderOrder":-1,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F03-curls-rear.png?v=c03aaea4"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F03-curls-front.png?v=1116c0fb"},{"id":"front","renderOrder":9,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F03-curls-front.png?v=1da75b46"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F03-curls-front.png?v=1116c0fb"}],"face-exhausted":[{"id":"rear","renderOrder":-1,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F04-curls-rear.png?v=3b4f78d7"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F04-curls-front.png?v=49e4ae14"},{"id":"front","renderOrder":9,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F04-curls-front.png?v=fa747806"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F04-curls-front.png?v=49e4ae14"}],"face-elder":[{"id":"rear","renderOrder":-1,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F05-curls-rear.png?v=3bb896d2"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F05-curls-front.png?v=7c20d2c3"},{"id":"front","renderOrder":9,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F05-curls-front.png?v=c31db7e9"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F05-curls-front.png?v=7c20d2c3"}],"face-alternative":[{"id":"rear","renderOrder":-1,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F06-curls-rear.png?v=697ae8d8"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F06-curls-front.png?v=945a6145"},{"id":"front","renderOrder":9,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F06-curls-front.png?v=9c6a5d81"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F06-curls-front.png?v=945a6145"}],"face-ginger-soft":[{"id":"rear","renderOrder":-1,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F07-curls-rear.png?v=2b2f353e"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F07-curls-front.png?v=39480858"},{"id":"front","renderOrder":9,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F07-curls-front.png?v=4b77465f"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F07-curls-front.png?v=39480858"}],"face-goth-septum":[{"id":"rear","renderOrder":-1,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F08-curls-rear.png?v=3e27509e"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F08-curls-front.png?v=103b0ecf"},{"id":"front","renderOrder":9,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F08-curls-front.png?v=ea6fb0d9"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F08-curls-front.png?v=103b0ecf"}],"face-goth-black-lips":[{"id":"rear","renderOrder":-1,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F09-curls-rear.png?v=86ad6aa4"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F09-curls-front.png?v=d29b7fe6"},{"id":"front","renderOrder":9,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F09-curls-front.png?v=f1739674"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F09-curls-front.png?v=d29b7fe6"}],"face-female-new-defined-brows":[{"id":"rear","renderOrder":-1,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F10-curls-rear.png?v=c163ce57"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F10-curls-front.png?v=962ce050"},{"id":"front","renderOrder":9,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F10-curls-front.png?v=137c6935"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F10-curls-front.png?v=962ce050"}],"face-female-new-blue-gaze":[{"id":"rear","renderOrder":-1,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F11-curls-rear.png?v=8500fe87"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F11-curls-front.png?v=64c4e73e"},{"id":"front","renderOrder":9,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F11-curls-front.png?v=1761663c"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F11-curls-front.png?v=64c4e73e"}],"face-female-new-freckled":[{"id":"rear","renderOrder":-1,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F12-curls-rear.png?v=99b6b7ea"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F12-curls-front.png?v=da281177"},{"id":"front","renderOrder":9,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F12-curls-front.png?v=99f0ad3d"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F12-curls-front.png?v=da281177"}],"face-female-new-light-eyes":[{"id":"rear","renderOrder":-1,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F14-curls-rear.png?v=82cb62b0"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F14-curls-front.png?v=af51c25b"},{"id":"front","renderOrder":9,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F14-curls-front.png?v=78694d53"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F14-curls-front.png?v=af51c25b"}],"face-female-new-pierced":[{"id":"rear","renderOrder":-1,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F15-curls-rear.png?v=95faafef"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F15-curls-front.png?v=1a18d2f7"},{"id":"front","renderOrder":9,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F15-curls-front.png?v=9a1873d3"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F15-curls-front.png?v=1a18d2f7"}],"face-female-new-soft-gaze":[{"id":"rear","renderOrder":-1,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F16-curls-rear.png?v=2edd4732"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F16-curls-front.png?v=481ef39d"},{"id":"front","renderOrder":9,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F16-curls-front.png?v=eaf5d070"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F16-curls-front.png?v=481ef39d"}],"face-female-new-almond-eyes":[{"id":"rear","renderOrder":-1,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F17-curls-rear.png?v=4a22db52"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F17-curls-front.png?v=037b2a36"},{"id":"front","renderOrder":9,"genderVariants":{"female":"assets/wardrobe/hair/female-approved-20261104/F17-curls-front.png?v=37959853"},"colorReference":"assets/wardrobe/hair/female-approved-20261104/palette/F17-curls-front.png?v=037b2a36"}]}}},
    {
        id: 'patient-tunic', slot: 'upperBody', name: 'Лікарняна туніка', icon: 'shirt',
        description: 'Легка лікарняна туніка вільного крою.',
        availableByDefault: true, starterForPatient: true, fittedToGender: true,
        genderVariants: PAPER_DOLL_TUNIC_IMAGES,
        layers: [
            { id: 'front', genderVariants: PAPER_DOLL_TUNIC_IMAGES },
            { id: 'neckline', genders: ['female'], renderOrder: 2,
                genderVariants: { female: 'assets/wardrobe/clothing/patient/female_neckline_skin_underlay.png?v=8a9076fa' } }
        ]
    },
    {"id":"beard-01","thumbnail":"assets/wardrobe/beards/approved-20261105/thumb-01.png?v=68b4399c","slot":"beard","name":"Коротка борода","icon":"user","genders":["male"],"availableByDefault":true,"fittedToGender":true,"renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M01-01.png?v=3f9ca19d"},"placementByGender":{"male":{"x":0,"y":0,"width":941,"height":1672}},"layersByFace":{"male":{"@native":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M01-01.png?v=3f9ca19d"}}],"face-asian":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M02-01.png?v=617e21d0"}}],"face-young":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M03-01.png?v=d2f0e66c"}}],"face-exhausted":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M04-01.png?v=d2f0e66c"}}],"face-elder":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M05-01.png?v=d2f0e66c"}}],"face-alternative":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M06-01.png?v=d2f0e66c"}}],"face-male-goth-pierced":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M07-01.png?v=14ac00c7"}}],"face-male-freckled":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M08-01.png?v=d2f0e66c"}}],"face-male-blue-eyes":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M09-01.png?v=d2f0e66c"}}],"face-male-new-neutral":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M10-01.png?v=87e4f34b"}}],"face-male-new-almond":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M11-01.png?v=36d2c803"}}],"face-male-new-defined":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M12-01.png?v=3f1abcf2"}}],"face-male-new-youthful":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M13-01.png?v=7624b476"}}],"face-male-new-mature":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M14-01.png?v=70174a3f"}}],"face-male-new-freckled-pierced":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M15-01.png?v=e533ca9b"}}],"face-male-new-stern":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M16-01.png?v=072b6f25"}}]}},"layers":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M01-01.png?v=3f9ca19d"}}]},
    {"id":"beard-02","thumbnail":"assets/wardrobe/beards/approved-20261105/thumb-02.png?v=db52fa03","slot":"beard","name":"Класичні вуса","icon":"user","genders":["male"],"availableByDefault":true,"fittedToGender":true,"renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M01-02.png?v=e5c72839"},"placementByGender":{"male":{"x":0,"y":0,"width":941,"height":1672}},"layersByFace":{"male":{"@native":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M01-02.png?v=e5c72839"}}],"face-asian":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M02-02.png?v=48abc389"}}],"face-young":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M03-02.png?v=5a97cb81"}}],"face-exhausted":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M04-02.png?v=5a97cb81"}}],"face-elder":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M05-02.png?v=5a97cb81"}}],"face-alternative":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M06-02.png?v=5a97cb81"}}],"face-male-goth-pierced":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M07-02.png?v=234afa7c"}}],"face-male-freckled":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M08-02.png?v=5a97cb81"}}],"face-male-blue-eyes":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M09-02.png?v=5a97cb81"}}],"face-male-new-neutral":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M10-02.png?v=ab4e005a"}}],"face-male-new-almond":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M11-02.png?v=9178d1a6"}}],"face-male-new-defined":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M12-02.png?v=a9b31806"}}],"face-male-new-youthful":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M13-02.png?v=9178d1a6"}}],"face-male-new-mature":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M14-02.png?v=98b8ffe0"}}],"face-male-new-freckled-pierced":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M15-02.png?v=cdb8f1e4"}}],"face-male-new-stern":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M16-02.png?v=285bed45"}}]}},"layers":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M01-02.png?v=e5c72839"}}]},
    {"id":"beard-03","thumbnail":"assets/wardrobe/beards/approved-20261105/thumb-03.png?v=20f5f83f","slot":"beard","name":"Еспаньйолка","icon":"user","genders":["male"],"availableByDefault":true,"fittedToGender":true,"renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M01-03.png?v=3369750e"},"placementByGender":{"male":{"x":0,"y":0,"width":941,"height":1672}},"layersByFace":{"male":{"@native":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M01-03.png?v=3369750e"}}],"face-asian":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M02-03.png?v=b1b6cdd7"}}],"face-young":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M03-03.png?v=2aaaff4d"}}],"face-exhausted":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M04-03.png?v=2aaaff4d"}}],"face-elder":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M05-03.png?v=2aaaff4d"}}],"face-alternative":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M06-03.png?v=2aaaff4d"}}],"face-male-goth-pierced":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M07-03.png?v=35fed7d7"}}],"face-male-freckled":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M08-03.png?v=2aaaff4d"}}],"face-male-blue-eyes":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M09-03.png?v=2aaaff4d"}}],"face-male-new-neutral":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M10-03.png?v=9d3ec0bd"}}],"face-male-new-almond":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M11-03.png?v=cea08d82"}}],"face-male-new-defined":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M12-03.png?v=8f789da5"}}],"face-male-new-youthful":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M13-03.png?v=dc3778b0"}}],"face-male-new-mature":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M14-03.png?v=cea08d82"}}],"face-male-new-freckled-pierced":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M15-03.png?v=0298d364"}}],"face-male-new-stern":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M16-03.png?v=b987cf8f"}}]}},"layers":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M01-03.png?v=3369750e"}}]},
    {"id":"beard-04","thumbnail":"assets/wardrobe/beards/approved-20261105/thumb-04.png?v=c164c381","slot":"beard","name":"Бакенбарди","icon":"user","genders":["male"],"availableByDefault":true,"fittedToGender":true,"renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M01-04.png?v=c690458e"},"placementByGender":{"male":{"x":0,"y":0,"width":941,"height":1672}},"layersByFace":{"male":{"@native":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M01-04.png?v=c690458e"}}],"face-asian":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M02-04.png?v=951e4d87"}}],"face-young":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M03-04.png?v=c423a8ca"}}],"face-exhausted":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M04-04.png?v=c423a8ca"}}],"face-elder":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M05-04.png?v=c423a8ca"}}],"face-alternative":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M06-04.png?v=c423a8ca"}}],"face-male-goth-pierced":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M07-04.png?v=eea98f1d"}}],"face-male-freckled":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M08-04.png?v=c423a8ca"}}],"face-male-blue-eyes":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M09-04.png?v=c423a8ca"}}],"face-male-new-neutral":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M10-04.png?v=142613a1"}}],"face-male-new-almond":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M11-04.png?v=08991062"}}],"face-male-new-defined":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M12-04.png?v=142613a1"}}],"face-male-new-youthful":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M13-04.png?v=08991062"}}],"face-male-new-mature":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M14-04.png?v=42633f67"}}],"face-male-new-freckled-pierced":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M15-04.png?v=de8261cd"}}],"face-male-new-stern":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M16-04.png?v=142613a1"}}]}},"layers":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M01-04.png?v=c690458e"}}]},
    {"id":"beard-05","thumbnail":"assets/wardrobe/beards/approved-20261105/thumb-05.png?v=ce1fcfef","slot":"beard","name":"Довга борода","icon":"user","genders":["male"],"availableByDefault":true,"fittedToGender":true,"renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M01-05.png?v=93748a2f"},"placementByGender":{"male":{"x":0,"y":0,"width":941,"height":1672}},"layersByFace":{"male":{"@native":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M01-05.png?v=93748a2f"}}],"face-asian":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M02-05.png?v=fb161e93"}}],"face-young":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M03-05.png?v=e7f21bfa"}}],"face-exhausted":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M04-05.png?v=e7f21bfa"}}],"face-elder":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M05-05.png?v=e7f21bfa"}}],"face-alternative":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M06-05.png?v=e7f21bfa"}}],"face-male-goth-pierced":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M07-05.png?v=9de3a8ac"}}],"face-male-freckled":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M08-05.png?v=e7f21bfa"}}],"face-male-blue-eyes":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M09-05.png?v=e7f21bfa"}}],"face-male-new-neutral":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M10-05.png?v=f0303fa8"}}],"face-male-new-almond":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M11-05.png?v=f72929f1"}}],"face-male-new-defined":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M12-05.png?v=e04dea8b"}}],"face-male-new-youthful":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M13-05.png?v=6221a176"}}],"face-male-new-mature":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M14-05.png?v=f72929f1"}}],"face-male-new-freckled-pierced":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M15-05.png?v=7b45d776"}}],"face-male-new-stern":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M16-05.png?v=f3e5ef3c"}}]}},"layers":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M01-05.png?v=93748a2f"}}]},
    {"id":"beard-06","thumbnail":"assets/wardrobe/beards/approved-20261105/thumb-06.png?v=ad0d6013","slot":"beard","name":"Підкручені вуса","icon":"user","genders":["male"],"availableByDefault":true,"fittedToGender":true,"renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M01-06.png?v=daf96889"},"placementByGender":{"male":{"x":0,"y":0,"width":941,"height":1672}},"layersByFace":{"male":{"@native":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M01-06.png?v=daf96889"}}],"face-asian":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M02-06.png?v=86c96cd8"}}],"face-young":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M03-06.png?v=04391027"}}],"face-exhausted":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M04-06.png?v=04391027"}}],"face-elder":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M05-06.png?v=04391027"}}],"face-alternative":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M06-06.png?v=04391027"}}],"face-male-goth-pierced":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M07-06.png?v=2c76dcc4"}}],"face-male-freckled":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M08-06.png?v=04391027"}}],"face-male-blue-eyes":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M09-06.png?v=04391027"}}],"face-male-new-neutral":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M10-06.png?v=aab8c6f2"}}],"face-male-new-almond":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M11-06.png?v=0cad30ee"}}],"face-male-new-defined":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M12-06.png?v=34be1644"}}],"face-male-new-youthful":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M13-06.png?v=0cad30ee"}}],"face-male-new-mature":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M14-06.png?v=7275af9a"}}],"face-male-new-freckled-pierced":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M15-06.png?v=a2dd42b6"}}],"face-male-new-stern":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M16-06.png?v=4fa66b5b"}}]}},"layers":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M01-06.png?v=daf96889"}}]},
    {"id":"beard-07","thumbnail":"assets/wardrobe/beards/approved-20261105/thumb-07.png?v=9b2a7287","slot":"beard","name":"Борода без вусів","icon":"user","genders":["male"],"availableByDefault":true,"fittedToGender":true,"renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M01-07.png?v=4ab4b41c"},"placementByGender":{"male":{"x":0,"y":0,"width":941,"height":1672}},"layersByFace":{"male":{"@native":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M01-07.png?v=4ab4b41c"}}],"face-asian":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M02-07.png?v=c9ef26fe"}}],"face-young":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M03-07.png?v=8c2e354e"}}],"face-exhausted":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M04-07.png?v=8c2e354e"}}],"face-elder":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M05-07.png?v=8c2e354e"}}],"face-alternative":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M06-07.png?v=8c2e354e"}}],"face-male-goth-pierced":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M07-07.png?v=e52be874"}}],"face-male-freckled":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M08-07.png?v=8c2e354e"}}],"face-male-blue-eyes":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M09-07.png?v=8c2e354e"}}],"face-male-new-neutral":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M10-07.png?v=f7f97158"}}],"face-male-new-almond":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M11-07.png?v=b3914759"}}],"face-male-new-defined":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M12-07.png?v=f7f97158"}}],"face-male-new-youthful":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M13-07.png?v=b3914759"}}],"face-male-new-mature":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M14-07.png?v=67858fd8"}}],"face-male-new-freckled-pierced":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M15-07.png?v=12147928"}}],"face-male-new-stern":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M16-07.png?v=8c2e354e"}}]}},"layers":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M01-07.png?v=4ab4b41c"}}]},
    {"id":"beard-08","thumbnail":"assets/wardrobe/beards/approved-20261105/thumb-08.png?v=e74a76eb","slot":"beard","name":"Вуса «підкова»","icon":"user","genders":["male"],"availableByDefault":true,"fittedToGender":true,"renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M01-08.png?v=18f66aa6"},"placementByGender":{"male":{"x":0,"y":0,"width":941,"height":1672}},"layersByFace":{"male":{"@native":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M01-08.png?v=18f66aa6"}}],"face-asian":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M02-08.png?v=57bc9a08"}}],"face-young":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M03-08.png?v=b6831a36"}}],"face-exhausted":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M04-08.png?v=b6831a36"}}],"face-elder":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M05-08.png?v=b6831a36"}}],"face-alternative":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M06-08.png?v=b6831a36"}}],"face-male-goth-pierced":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M07-08.png?v=1c38ddd2"}}],"face-male-freckled":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M08-08.png?v=b6831a36"}}],"face-male-blue-eyes":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M09-08.png?v=b6831a36"}}],"face-male-new-neutral":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M10-08.png?v=3f285d7d"}}],"face-male-new-almond":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M11-08.png?v=862ddffe"}}],"face-male-new-defined":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M12-08.png?v=4cf74357"}}],"face-male-new-youthful":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M13-08.png?v=7e1400ca"}}],"face-male-new-mature":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M14-08.png?v=f7b4ed68"}}],"face-male-new-freckled-pierced":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M15-08.png?v=45b17ced"}}],"face-male-new-stern":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M16-08.png?v=4810930b"}}]}},"layers":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M01-08.png?v=18f66aa6"}}]},
    {"id":"beard-09","thumbnail":"assets/wardrobe/beards/approved-20261105/thumb-09.png?v=04e6d44c","slot":"beard","name":"Подовжена борідка","icon":"user","genders":["male"],"availableByDefault":true,"fittedToGender":true,"renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M01-09.png?v=ddd9be16"},"placementByGender":{"male":{"x":0,"y":0,"width":941,"height":1672}},"layersByFace":{"male":{"@native":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M01-09.png?v=ddd9be16"}}],"face-asian":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M02-09.png?v=d1a962a2"}}],"face-young":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M03-09.png?v=559eb1af"}}],"face-exhausted":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M04-09.png?v=559eb1af"}}],"face-elder":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M05-09.png?v=559eb1af"}}],"face-alternative":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M06-09.png?v=559eb1af"}}],"face-male-goth-pierced":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M07-09.png?v=41e441a2"}}],"face-male-freckled":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M08-09.png?v=559eb1af"}}],"face-male-blue-eyes":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M09-09.png?v=559eb1af"}}],"face-male-new-neutral":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M10-09.png?v=d75ff5d5"}}],"face-male-new-almond":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M11-09.png?v=24d1883e"}}],"face-male-new-defined":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M12-09.png?v=d75ff5d5"}}],"face-male-new-youthful":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M13-09.png?v=24d1883e"}}],"face-male-new-mature":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M14-09.png?v=3959883f"}}],"face-male-new-freckled-pierced":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M15-09.png?v=e8ac965c"}}],"face-male-new-stern":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M16-09.png?v=559eb1af"}}]}},"layers":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M01-09.png?v=ddd9be16"}}]},
    {"id":"beard-10","thumbnail":"assets/wardrobe/beards/approved-20261105/thumb-10.png?v=f5f4e01a","slot":"beard","name":"Роздвоєна борода","icon":"user","genders":["male"],"availableByDefault":true,"fittedToGender":true,"renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M01-10.png?v=6ff034db"},"placementByGender":{"male":{"x":0,"y":0,"width":941,"height":1672}},"layersByFace":{"male":{"@native":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M01-10.png?v=6ff034db"}}],"face-asian":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M02-10.png?v=dc32c38b"}}],"face-young":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M03-10.png?v=41bc3044"}}],"face-exhausted":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M04-10.png?v=41bc3044"}}],"face-elder":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M05-10.png?v=41bc3044"}}],"face-alternative":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M06-10.png?v=41bc3044"}}],"face-male-goth-pierced":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M07-10.png?v=c32a3370"}}],"face-male-freckled":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M08-10.png?v=41bc3044"}}],"face-male-blue-eyes":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M09-10.png?v=41bc3044"}}],"face-male-new-neutral":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M10-10.png?v=bb9907f5"}}],"face-male-new-almond":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M11-10.png?v=55ac66e9"}}],"face-male-new-defined":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M12-10.png?v=34b39509"}}],"face-male-new-youthful":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M13-10.png?v=b0d65a0b"}}],"face-male-new-mature":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M14-10.png?v=55ac66e9"}}],"face-male-new-freckled-pierced":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M15-10.png?v=3f7db117"}}],"face-male-new-stern":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M16-10.png?v=87468171"}}]}},"layers":[{"id":"front","renderOrder":8,"genderVariants":{"male":"assets/wardrobe/beards/approved-20261105/M01-10.png?v=6ff034db"}}]},
    { id: 'gear-knife', avatarWeapon: true, thumbnail: 'avatar-core/assets/weapons/knife-view-20261025/knife-view.thumb.png', slot: 'weapon', name: 'Іржавий ніж', inventoryName: 'Іржавий ніж', inventoryCategory: 'weapon', image: null, icon: 'knife' },
    { id: 'gear-pm', slot: 'weapon', name: 'ПМ (Пістолет Макарова)', inventoryName: 'ПМ (Пістолет Макарова)', inventoryCategory: 'weapon', image: null, icon: 'pistol' },
    { id: 'gear-aks', avatarWeapon: true, thumbnail: 'avatar-core/assets/weapons/user-ak47-20261026/ak47-thumb.png', slot: 'weapon', name: 'Штурмовий АКС-74У', inventoryName: 'Штурмовий АКС-74У', inventoryCategory: 'weapon', image: null, icon: 'rifle' },
    { id: 'gear-helmet', slot: 'headwear', name: 'Побитий шолом санітара', inventoryName: 'Побитий шолом санітара', inventoryCategory: 'helmet', image: null, icon: 'helmet' },
    {
    "id": "gear-br1",
    "slot": "armor",
    "name": "Графітовий БР-1",
    "inventoryName": "Бронежилет БР-1",
    "inventoryCategory": "armor",
    "image": null,
    "icon": "shield",
    "genders": [
        "male",
        "female"
    ],
    "fittedToGender": true,
    "poseAwareClothing": true,
    "poseClothingPart": "armor",
    "poseClothingByGender": {
        "male": {
            "idle": "assets/wardrobe/armor/br1/male-front.png?v=12194ab6e21e",
            "melee": "assets/wardrobe/armor/br1/male-front.png?v=12194ab6e21e",
            "rifle": "assets/wardrobe/armor/br1/male-front.png?v=12194ab6e21e"
        },
        "female": {
            "idle": "assets/wardrobe/armor/br1/female-front.png?v=e939b8747966",
            "melee": "assets/wardrobe/armor/br1/female-melee-front.png?v=99e1b40192e6",
            "rifle": "assets/wardrobe/armor/br1/female-front.png?v=e939b8747966"
        }
    },
    "poseClothingBackByGender": {
        "male": {
            "idle": "assets/wardrobe/armor/br1/male-belt-rear.png?v=2be9c44b5d08",
            "melee": "assets/wardrobe/armor/br1/male-belt-rear.png?v=2be9c44b5d08",
            "rifle": "assets/wardrobe/armor/br1/male-belt-rear.png?v=2be9c44b5d08"
        },
        "female": {
            "idle": "assets/wardrobe/armor/br1/female-belt-rear.png?v=e57b838631e7",
            "melee": "assets/wardrobe/armor/br1/female-belt-rear.png?v=e57b838631e7",
            "rifle": "assets/wardrobe/armor/br1/female-belt-rear.png?v=e57b838631e7"
        }
    },
    "poseClothingArmSupportByGender": {
        "male": {
            "idle": "assets/wardrobe/armor/br1/male-arm-support.png?v=c6dda5094967",
            "melee": "assets/wardrobe/armor/br1/male-arm-support.png?v=c6dda5094967",
            "rifle": "assets/wardrobe/armor/br1/male-arm-support.png?v=c6dda5094967"
        },
        "female": {
            "idle": "assets/wardrobe/armor/br1/female-arm-support.png?v=ef363adab7ef",
            "melee": "assets/wardrobe/armor/br1/female-melee-front.png?v=99e1b40192e6",
            "rifle": "assets/wardrobe/armor/br1/female-arm-support.png?v=ef363adab7ef"
        }
    },
    "poseClothingArmOwner": "br1-reviewed-20261123",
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
    "genderVariants": {
        "male": "assets/wardrobe/armor/br1/male-front.png?v=12194ab6e21e",
        "female": "assets/wardrobe/armor/br1/female-front.png?v=e939b8747966"
    },
    "thumbnailByGender": {
        "male": "assets/wardrobe/armor/br1/male-front.png?v=12194ab6e21e",
        "female": "assets/wardrobe/armor/br1/female-front.png?v=e939b8747966"
    },
    "placement": {
        "x": 0,
        "y": 0,
        "width": 941,
        "height": 1672
    },
    "artApproval": "approved-20261123",
    "layers": [
        {
            "id": "rear",
            "genderVariants": {
                "male": "assets/wardrobe/armor/br1/male-belt-rear.png?v=2be9c44b5d08",
                "female": "assets/wardrobe/armor/br1/female-belt-rear.png?v=e57b838631e7"
            },
            "renderOrder": -1
        },
        {
            "id": "front",
            "genderVariants": {
                "male": "assets/wardrobe/armor/br1/male-front.png?v=12194ab6e21e",
                "female": "assets/wardrobe/armor/br1/female-front.png?v=e939b8747966"
            },
            "renderOrder": 5
        }
    ]
}
];
const PAPER_DOLL_LEGACY_ITEMS = { 'sample-headwear': 'gear-helmet', 'sample-armor': 'gear-br1', 'sample-weapon': 'gear-pm' };
const WARDROBE_CATEGORIES = {
    appearance: { label: 'Зовнішність', icon: 'user', slots: ['baseBody', 'face', 'hair', 'beard'] },
    clothes: { label: 'Одяг', icon: 'shirt', slots: ['upperBody', 'outerwear', 'pants', 'footwear', 'gloves'] },
    gear: { label: 'Броня та спорядження', icon: 'shield', slots: ['headwear', 'armor', 'loadout', 'back'] },
    weapons: { label: 'Зброя', icon: 'swords', slots: ['weapon'] },
    accessories: { label: 'Аксесуари', icon: 'key', slots: ['accessory'] }
};
