"""Resolve superseded art only for the immutable historical repair contracts.

Current assets are tested independently in test_female_faces. We keep the old
neck/retouch assertions against their original bytes instead of rewriting old
manifests to claim a different approved portrait is the same image.
"""
import hashlib
import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def female_proportions_revision():
    return json.loads((ROOT/'review/female-avatar-proportions-20261124/revision.json').read_text())


def female_proportions_before_bytes(relative):
    """Immutable pre-revision source, never a substitute for runtime checks."""
    receipt = female_proportions_revision()
    record = receipt['runtime'].get(str(relative)) or receipt.get('cache_runtime', {})[str(relative)]
    data = subprocess.check_output(['git', 'show', receipt['before_commit']+':'+str(relative)], cwd=ROOT)
    assert hashlib.sha256(data).hexdigest() == record['before_sha256']
    return data


def male_release_asset(relative):
    relative=Path(relative)
    if relative.is_absolute():relative=relative.relative_to(ROOT)
    old=ROOT/'review/male-heads-full-library/before-assets'/relative
    return old if old.is_file() else ROOT/relative


def female_independent_asset(relative):
    """Exact b00712b assets for the historical independent neck repair tests.

    The user's subsequent female-base replacement has its own current-resource
    tests. It must not rewrite the old repair's image or tone reference.
    """
    relative = Path(relative)
    if relative.is_absolute(): relative = relative.relative_to(ROOT)
    old = ROOT/'review/female-base-replacement/before-assets'/relative
    return old if old.is_file() else male_release_asset(relative)


def historical_asset(relative):
    relative = Path(relative)
    if relative.is_absolute(): relative = relative.relative_to(ROOT)
    manifest = ROOT/'review/female-faces-integration/integration-manifest.json'
    if manifest.exists():
        data = json.loads(manifest.read_text())
        changed = {e[k] for e in data['files'] for k in ['output','mask']}
        if str(relative) in changed and str(relative) in data['before_sha256']:
            old = manifest.parent/'before/assets'/relative
            assert hashlib.sha256(old.read_bytes()).hexdigest() == data['before_sha256'][str(relative)]
            return old
    return female_independent_asset(relative)


def approved_current_hash(relative, old_hash):
    """No broad exemption: only the explicit user-approved replacement list."""
    # Only the recorded renderer modules may advance for the Mosin variant.
    mosin = ROOT/'review/mosin-rifle/runtime-receipt.json'
    if mosin.is_file():
        receipt = json.loads(mosin.read_text())
        entry = receipt['runtime'].get(str(relative))
        if entry and Path(relative).suffix == '.mjs':
            original = subprocess.check_output(['git', 'show', receipt['before_commit']+':'+str(relative)], cwd=ROOT)
            assert hashlib.sha256(original).hexdigest() == entry['before_sha256']
            return entry['sha256']
    proportions = ROOT/'review/female-avatar-proportions-20261124/revision.json'
    if proportions.is_file():
        replacement = female_proportions_revision()['runtime'].get(str(relative))
        if replacement and old_hash == replacement['before_sha256']:
            female_proportions_before_bytes(relative)
            return replacement['sha256']
    if hashlib.sha256((ROOT/relative).read_bytes()).hexdigest()==old_hash:
        return old_hash
    # UI/renderer code has approved successors after the historical art releases.
    # Pin it to the pre-cleanup main snapshot; never exempt image bytes here.
    cleanup=ROOT/'docs/cleanup-summary.json'
    if Path(relative).suffix in {'.js','.mjs','.css','.html'} and cleanup.is_file():
        approved=json.loads(cleanup.read_text())['protectedRuntimeFiles'].get(str(relative))
        if approved:
            cache=female_proportions_revision().get('cache_runtime',{}).get(str(relative)) if proportions.is_file() else None
            if cache:
                assert cache['superseded_cleanup_sha256']==approved
                female_proportions_before_bytes(relative)
                return cache['sha256']
            return approved
    insert=ROOT/'review/weapon-insert-20261106/runtime-receipt.json'
    if insert.exists():
        receipt=json.loads(insert.read_text())
        if receipt['runtime_before_sha256'].get(relative)==old_hash:
            assert hashlib.sha256((insert.parent/'before'/relative).read_bytes()).hexdigest()==old_hash
            return receipt['runtime_after_sha256'][relative]
    rarity=ROOT/'review/rarity-cards-20261106/runtime-receipt.json'
    if rarity.exists():
        receipt=json.loads(rarity.read_text())
        if receipt['runtime_before_sha256'].get(relative)==old_hash:
            assert hashlib.sha256((rarity.parent/'before'/relative).read_bytes()).hexdigest()==old_hash
            return approved_current_hash(relative,receipt['runtime_after_sha256'][relative])
    documents=ROOT/'review/document-system-20261106/runtime-receipt.json'
    if documents.exists():
        receipt=json.loads(documents.read_text())
        if receipt['runtime_before_sha256'].get(relative)==old_hash:
            assert hashlib.sha256((documents.parent/'before'/relative).read_bytes()).hexdigest()==old_hash
            return approved_current_hash(relative,receipt['runtime_after_sha256'][relative])
    controls=ROOT/'review/wardrobe-controls-20261106/runtime-receipt.json'
    if controls.exists():
        receipt=json.loads(controls.read_text())
        if receipt['runtime_before_sha256'].get(relative)==old_hash:
            assert hashlib.sha256((controls.parent/'before'/relative).read_bytes()).hexdigest()==old_hash
            return approved_current_hash(relative,receipt['runtime_after_sha256'][relative])
    refinement=ROOT/'review/wardrobe-refinement-20261106/runtime-receipt.json'
    if refinement.exists():
        receipt=json.loads(refinement.read_text())
        if receipt['runtime_before_sha256'].get(relative)==old_hash:
            assert hashlib.sha256((refinement.parent/'before'/relative).read_bytes()).hexdigest()==old_hash
            return approved_current_hash(relative,receipt['runtime_after_sha256'][relative])
    weapons=ROOT/'review/weapon-archive-20261106/runtime-receipt.json'
    if weapons.exists():
        receipt=json.loads(weapons.read_text())
        if receipt['runtime_before_sha256'].get(relative)==old_hash:
            assert hashlib.sha256((weapons.parent/'before'/relative).read_bytes()).hexdigest()==old_hash
            return approved_current_hash(relative,receipt['runtime_after_sha256'][relative])
    rendering=ROOT/'review/avatar-render-fixes-20261105/runtime-receipt.json'
    if rendering.exists():
        receipt=json.loads(rendering.read_text())
        if receipt['runtime_before_sha256'].get(relative)==old_hash:
            assert hashlib.sha256((rendering.parent/'before'/relative).read_bytes()).hexdigest()==old_hash
            return approved_current_hash(relative,receipt['runtime_after_sha256'][relative])
    wrist=ROOT/'review/female-knife-wrist-20261105/runtime-receipt.json'
    if wrist.exists():
        receipt=json.loads(wrist.read_text())
        if receipt['runtime_before_sha256'].get(relative)==old_hash:
            assert hashlib.sha256((wrist.parent/'before'/relative).read_bytes()).hexdigest()==old_hash
            return approved_current_hash(relative,receipt['runtime_after_sha256'][relative])
    beards=ROOT/'review/male-facial-hair-approved-20261105/runtime-receipt.json'
    if beards.exists():
        receipt=json.loads(beards.read_text())
        if receipt['runtime_before_sha256'].get(relative)==old_hash:
            assert hashlib.sha256((beards.parent/'before'/relative).read_bytes()).hexdigest()==old_hash
            return approved_current_hash(relative,receipt['runtime_after_sha256'][relative])
    female=ROOT/'review/female-two-approved-20261104/integration.json'
    if female.exists():
        receipt=json.loads(female.read_text())
        if receipt['runtime_before_sha256'].get(relative)==old_hash:
            assert hashlib.sha256((female.parent/'before'/relative).read_bytes()).hexdigest()==old_hash
            return approved_current_hash(relative,receipt['runtime_after_sha256'][relative])
    correction=ROOT/'review/curly-crop-scalp-cleanup-20261104/runtime-receipt.json'
    if correction.exists():
        repair=json.loads(correction.read_text())
        if repair['runtime_before_sha256'].get(relative)==old_hash:
            saved=correction.parent/'before'/relative
            assert hashlib.sha256(saved.read_bytes()).hexdigest()==old_hash
            return approved_current_hash(relative,repair['runtime_after_sha256'][relative])
    latest=ROOT/'review/male-head-hair-20261104/runtime-receipt.json'
    if latest.exists():
        receipt=json.loads(latest.read_text())
        baseline=receipt.get('unchanged_baseline_runtime',{}).get(relative)
        if baseline and old_hash in baseline['historical_hashes']:
            assert hashlib.sha256((ROOT/baseline['archived_baseline']).read_bytes()).hexdigest()==baseline['sha256']
            return approved_current_hash(relative,baseline['sha256'])
        if receipt['runtime_before_sha256'].get(relative)==old_hash or old_hash in receipt.get('superseded_runtime_sha256',{}).get(relative,[]):
            return approved_current_hash(relative,receipt['runtime_after_sha256'][relative])
    appearance=ROOT/'review/appearance-catalog-20261102/manifest.json'
    if appearance.exists():
        accepted=json.loads(appearance.read_text())
        if accepted['runtime_before_sha256'].get(relative)==old_hash:
            return approved_current_hash(relative,accepted['runtime_after_sha256'][relative])
    male=ROOT/'review/male-heads-full-library/integration-manifest.json'
    if male.exists():
        data=json.loads(male.read_text())
        if relative=='base_male.png':
            assert hashlib.sha256(male_release_asset(relative).read_bytes()).hexdigest()==old_hash
            return data['base_sha256']
        for e in data['files']:
            for key,h in [('output','sha256'),('mask','mask_sha256')]:
                if e[key]==relative:
                    assert hashlib.sha256(male_release_asset(relative).read_bytes()).hexdigest()==old_hash
                    return e[h]
    replacement = ROOT/'review/female-base-replacement/replacement-manifest.json'
    if replacement.exists():
        for e in json.loads(replacement.read_text())['files']:
            if e['path'] == relative:
                # The original general-audit hash may predate the eight-face
                # release; its provenance remains in the original manifests.
                history = json.loads((ROOT/'review/female-faces-integration/integration-manifest.json').read_text())
                assert old_hash in {e['before_sha256'],history['before_sha256'].get(relative)}
                saved = replacement.parent/e['before']
                assert hashlib.sha256(saved.read_bytes()).hexdigest() == e['before_sha256']
                return approved_current_hash(relative,e['sha256'])
    manifest = ROOT/'review/female-faces-integration/integration-manifest.json'
    if manifest.exists():
        data=json.loads(manifest.read_text())
        for e in data['files']:
            for key, field in [('output','sha256'),('mask','mask_sha256')]:
                if e[key]==relative:
                    assert data['before_sha256'][relative]==old_hash
                    return e[field]
    return old_hash



def approved_female_arms_integration_html():
    """Original integration document, not a hash exemption for today's page.

    Later clipboard and responsive releases legitimately edit index.html. Keep
    the historical document's manifest contract and test current registrations
    separately; immutable avatar resources still use approved_current_hash.
    """
    return subprocess.check_output(
        ['git', 'show', 'c1190fc35f47a6735e8ccdb763fdf18100aaac55:index.html'],
        cwd=ROOT,
    )


def accepted_catalog_snapshot(items):
    """Apply only the enumerated approved retirements and three female head URLs."""
    path=ROOT/'review/appearance-catalog-20261102/manifest.json'
    if not path.exists():return items
    receipt=json.loads(path.read_text());retired=set(receipt['excluded_ids']);heads={h['id']:h for h in receipt['female_heads']}
    result=[]
    for item in items:
        if item['id'] in retired:continue
        item=json.loads(json.dumps(item))
        if item['id'] in heads:
            h=heads[item['id']];item['genderVariants']['female']=h['path']+'?v='+h['sha256'][:8]
        latest=ROOT/'review/male-head-hair-20261104/runtime-receipt.json'
        if latest.exists():
            changes=json.loads(latest.read_text()).get('catalog_changes',{})
            item.update(json.loads(latest.read_text()).get('preexisting_weapon_presentation',{}).get(item['id'],{}))
            item.update(changes.get(item['id'],{}))
        # The subsequently approved melee restoration enabled the existing knife.
        if item['id']=='gear-knife' and (ROOT/'review/male-facial-hair-approved-20261105/runtime-receipt.json').exists():
            item.pop('avatarPoseUnavailable',None);item['avatarWeapon']=True
        result.append(item)
    return result


def active_female_heads(heads):
    receipt=json.loads((ROOT/'review/appearance-catalog-20261102/manifest.json').read_text())
    corrected={h['id']:h for h in receipt['female_heads']};result=[]
    for head in heads:
        if head['id'] in receipt['excluded_ids']:continue
        head=dict(head)
        if head['id'] in corrected:
            h=corrected[head['id']];head['output']=h['path'];head['sha256']=h['sha256']
        result.append(head)
    return result
