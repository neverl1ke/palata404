/* Presentation only. The game controller owns selections, actions and saves. */
(() => {
    'use strict';
    const insigniaSources = {
        assault: 'assets/ui/training/assault-insignia.webp',
        sniper: 'assets/ui/training/sniper-insignia.webp',
        bulwark: 'assets/ui/training/bulwark-insignia.webp',
        medic: 'assets/ui/training/medic-insignia.webp'
    };
    const ids = Object.keys(insigniaSources);
    const labels={assault:['Штурмовик','Перехоплення'],sniper:['Снайпер','Вивірений удар'],bulwark:['Броненосець','Упор'],medic:['Медик','Польова перев’язка']};
    let mounted=false,timer=0,choosing=false,using=false,wardKey='',renderedWarningAt=0,paintedWarningAt=0,announcedWarningAt=0,opener=null;
    let previewId='assault';
    let medicVisit = null;
    const nodes={};
    const game=()=>globalThis.PalataCombatSpecializationGame;
    const text=value=>typeof value==='string'||typeof value==='number'?String(value):'';
    function element(tag,className,content){const node=document.createElement(tag);if(className)node.className=className;if(content!==undefined)node.textContent=text(content);return node;}
    function setText(node,value){const next=text(value);if(node.textContent!==next)node.textContent=next;}
    function setHidden(node,value){if(node.hidden!==value)node.hidden=value;}
    function definitions(){
        return ids.map(id=>{
            const definition=globalThis.PalataCombatSpecialization?.definitions?.[id];
            return {id,name:text(definition?.name)||labels[id][0],ability:text(definition?.ability)||labels[id][1],
                description:text(definition?.description),cost:text(definition?.cost)};
        });
    }
    function battleVisible(){
        const modal=nodes.raid;
        if(!modal||document.hidden||modal.hidden||modal.classList.contains('hidden')||!modal.getClientRects().length)return false;
        const style=getComputedStyle(modal);return style.display!=='none'&&style.visibility!=='hidden'&&Number(style.opacity)!==0;
    }
    function close(){
        if(!nodes.dialog?.open)return;
        nodes.dialog.close();
    }
    function open(trigger) {
        if (!mounted || !game()?.ward || battleVisible()) return false;
        if (nodes.dialog.open) return true;
        const ward = game().ward();
        if (!ward?.inWard) return false;
        if (typeof closeOtherModals === 'function' && closeOtherModals([]) === false) return false;
        previewId = ward.selected || 'assault';
        setStudyExpanded(false);
        opener = trigger || document.activeElement;
        setText(nodes.selectionResult, '');
        nodes.dialog.showModal();
        refreshWard(true);
        nodes.dialog.scrollTop = 0;
        nodes.close.focus({preventScroll:true});
        updateScrollControl();
        return true;
    }
    function updateScrollControl() {
        const dialog = nodes.dialog;
        if (!dialog?.open) return;
        const bottom = dialog.scrollTop + dialog.clientHeight >= dialog.scrollHeight - 2;
        if (bottom && document.activeElement === nodes.more) nodes.close.focus({preventScroll:true});
        setHidden(nodes.more, bottom);
    }

    function artwork(className, source) {
        const art = element('img', className);
        art.alt = '';
        art.draggable = false;
        if (source) art.src = source;
        return art;
    }

    function setPortrait(image, id, gender) {
        const source = 'assets/ui/training/' + id + '-study-' + gender + '.webp';
        if (image.getAttribute('src') !== source) image.src = source;
    }

    function setStudyExpanded(expanded) {
        nodes.study.dataset.expanded = String(expanded);
        nodes.studyToggle.setAttribute('aria-expanded', String(expanded));
        setText(nodes.studyToggle, expanded ? 'Згорнути опис' : 'Опис здібності');
        updateScrollControl();
    }

    async function choose(id) {
        if (choosing || !game()?.choose) return;
        choosing = true;
        setText(nodes.selectionResult, '');
        let result;
        try {
            result = await game().choose(id);
        } catch (_) {
            result = {ok:false, reason:'Не вдалося зберегти вибір. Спробуйте ще раз.'};
        } finally {
            choosing = false;
        }

        if (result?.ok && id) previewId = id;
        const chart = refreshWard(true);
        refreshBattle();
        if (!nodes.dialog.open) return;
        if (!result?.ok) {
            setText(nodes.selectionResult, result?.reason || 'Зараз вибір недоступний.');
            return;
        }

        const firstLesson = chart?.nodes.find(node => node.key === 'drill');
        const message = !id ? 'Спеціалізацію знято.'
            : firstLesson?.available ? 'Клас обрано. Натисніть «' + firstLesson.name + '», щоб витратити 1 очко.'
            : 'Обрано спеціалізацію «' + labels[id][0] + '».';
        setText(nodes.selectionResult, message);
        if (!id) nodes.dialog.scrollTop = 0;
        const focusTarget = id ? nodes.chartTitle : nodes.cards[previewId].button;
        focusTarget.focus({preventScroll:true});
    }

    function purchaseLesson(button, lesson) {
        const keyboard = button.matches(':focus-visible');
        const result = game().learn(button.dataset.path);
        setText(nodes.selectionResult, result.ok ? 'Вивчено: ' + button.dataset.name + '.' : result.reason);
        const chart = refreshWard(true);
        if (result.ok && nodes.dialog.open) {
            const continuation = chart?.nodes.find(node => node.available &&
                (node.requires === lesson.key || node.requiresAny?.includes(lesson.key)));
            const next = continuation ? nodes.lessons[continuation.key].button : nodes.map.querySelector('button:enabled');
            (next || nodes.chartTitle).focus({preventScroll:!keyboard});
        }
    }

    function lessonButton(lesson) {
        const button = element('button', 'training-node');
        button.type = 'button';
        const art = element('img', 'training-node-icon');
        const icon = lesson.path.startsWith('medic/')
            ? 'medic-node-' + lesson.key + '.webp'
            : 'node-' + lesson.key + '.svg';
        art.src = 'assets/ui/training/' + icon;
        art.alt = '';
        art.draggable = false;
        const name = element('strong', 'training-node-name');
        const effect = element('span', 'training-node-effect');
        const state = element('small', 'training-node-state');
        button.append(art, name, effect, state);
        button.addEventListener('click', () => purchaseLesson(button, lesson));
        nodes.lessons[lesson.key] = {button, name, effect, state};
        return button;
    }

    function renderChart(chart, ward, editable, definition) {
        if (nodes.map.dataset.specialization !== definition.id) {
            nodes.map.dataset.specialization = definition.id;
            nodes.map.replaceChildren();
            nodes.lessons = {};
            const root = chart.nodes.find(node => !node.requires && !node.requiresAny?.length);
            if (root) {
                nodes.map.append(lessonButton(root));
                const paths = element('div', 'training-paths');
                for (const branch of chart.nodes.filter(node => node.requires === root.key)) {
                    const lane = element('div', 'training-path');
                    lane.append(lessonButton(branch));
                    for (const tip of chart.nodes.filter(node => node.requires === branch.key)) {
                        lane.append(lessonButton(tip));
                    }
                    paths.append(lane);
                }
                nodes.map.append(paths);
                const signature = chart.nodes.find(node => node.requiresAny?.length);
                if (signature) {
                    const end = element('div', 'training-convergence');
                    end.append(lessonButton(signature));
                    nodes.map.append(end);
                }
            }
        }
        for (const node of chart.nodes) {
            const entry = nodes.lessons[node.key];
            if (!entry) continue;
            const button = entry.button;
            button.dataset.path = node.path;
            button.dataset.name = node.name;
            button.disabled = !editable || !node.available;
            const state = node.owned ? 'owned' : !node.ready ? 'locked'
                : !editable || !node.available ? 'waiting' : 'available';
            button.dataset.state = state;
            const parent = chart.nodes.find(other => other.key === node.requires);
            const routes = node.requiresAny?.map(key => chart.nodes.find(other => other.key === key)?.name).filter(Boolean);
            const status = node.owned ? 'Вивчено' : !ward.unlocked ? 'Після перемоги над Кларою'
                : !node.ready && routes?.length ? 'Спершу один із двох: ' + routes.join(' або ')
                : !node.ready && parent ? 'Спершу: ' + parent.name
                : !editable ? (ward.selected ? ward.reason : 'Оберіть спеціалізацію')
                : !node.available ? 'Бракує очок: ' + Math.max(0, node.cost - chart.points)
                : 'Вивчити';
            setText(entry.name, node.name);
            setText(entry.effect, node.effect);
            const price = node.cost === 1 ? '1 очко' : node.cost + ' очки';
            setText(entry.state, state === 'available' || state === 'owned' ? status + ' · ' + price : price + ' · ' + status);
        }
    }

    function refreshWard(force=false) {
        const ward = game()?.ward?.();
        setHidden(nodes.entry, !ward?.inWard);
        nodes.entry.setAttribute('aria-expanded', String(nodes.dialog.open));
        if (nodes.dialog.open && (!ward?.inWard || battleVisible())) close();
        if (!ward) return;
        const defs = definitions();
        const selected = defs.find(definition => definition.id === ward.selected);
        setText(nodes.entryCurrent, selected?.name || 'Не обрано');
        if (!nodes.dialog.open) return;

        const shown = (ward.canChoose && selected) || defs.find(definition => definition.id === previewId) || defs[0];
        const chart = ward.unlocked ? game().chart(shown.id) : null;
        setHidden(nodes.tree, !ward.unlocked);
        const key = JSON.stringify([ward, defs, choosing, chart, shown.id]);
        if (!force && key === wardKey) return;
        wardKey = key;
        for (const definition of defs) {
            const card = nodes.cards[definition.id];
            setPortrait(card.portrait, definition.id, ward.gender);
            const active = definition.id === ward.selected;
            const preview = !active && shown.id === definition.id;
            card.button.dataset.selected = String(active);
            card.button.dataset.preview = String(preview);
            card.button.setAttribute('aria-pressed', String(ward.canChoose ? active : shown.id === definition.id));
            card.button.disabled = choosing || (active && shown.id === definition.id);
            setText(card.name, definition.name);
            setText(card.label, active ? '✓ Обрано' : ward.canChoose ? 'Обрати' : preview ? 'Перегляд' : 'Переглянути');
            card.button.title = ward.canChoose ? definition.ability : ward.reason;
        }
        setPortrait(nodes.studyArt, shown.id, ward.gender);
        setText(nodes.ability, shown.ability);
        setText(nodes.abilityCost, shown.cost);
        setText(nodes.abilityDescription, shown.description);
        setText(nodes.chartTitle, 'Дерево · ' + shown.name);
        setHidden(nodes.balance, !chart);
        setText(nodes.balance, chart ? 'Спільні очки: ' + chart.points : '');
        const reason = !ward.unlocked ? 'Дерево відкриється після першої перемоги над Кларою.'
            : !ward.canChoose ? ward.reason
            : chart && !selected ? 'Оберіть спеціалізацію, щоб вивчати її вузли.' : '';
        setText(nodes.wardReason, reason);
        setHidden(nodes.wardReason, !reason);

        setHidden(nodes.map, !chart);
        setHidden(nodes.info, !chart);
        setText(nodes.chartIssue, chart ? '' : 'Не вдалося прочитати журнал підготовки. Вузли знову з’являться, коли збереження стане доступним.');
        if (chart) {
            setText(nodes.sources, 'За Клару: ' + chart.claraPoints + '/1 · За рівні: ' + chart.levelPoints + ' · За тренування: ' + chart.trainingPoints + '/4' +
                ' · Витрачено: ' + (chart.earned - chart.points));
            nodes.tracks.replaceChildren(...(chart.trainingTracks || []).map(track => {
                const item = element('li', '', track.name + (track.earned ? ' · зараховано' : ' · здобудьте I ранг'));
                item.dataset.claimed = String(track.earned);
                return item;
            }));
            renderChart(chart, ward, Boolean(selected && ward.canChoose), shown);
        } else {
            setText(nodes.sources, '');
            nodes.tracks.replaceChildren();
            if (nodes.map.childElementCount) {
                nodes.map.replaceChildren();
                delete nodes.map.dataset.specialization;
                nodes.lessons = {};
            }
        }
        nodes.none.disabled = choosing || !ward.canChoose || !selected;
        nodes.none.setAttribute('aria-pressed', String(!selected));
        updateScrollControl();
        return chart;
    }

    function warningVisible(dueAt){
        const deadline=Number(dueAt),warning=nodes.warning;
        if(!mounted||!Number.isFinite(deadline)||deadline<=Date.now()||deadline!==renderedWarningAt||deadline!==paintedWarningAt||warning.hidden||!battleVisible())return false;
        const rect=warning.getBoundingClientRect();
        if(rect.width<40||rect.height<20||rect.left<0||rect.top<0||rect.right>innerWidth+1||rect.bottom>innerHeight+1)return false;
        const style=getComputedStyle(warning);if(style.display==='none'||style.visibility==='hidden'||Number(style.opacity)===0)return false;
        const top=document.elementFromPoint(rect.left+rect.width/2,rect.top+rect.height/2);
        return Boolean(top&&(top===warning||warning.contains(top)));
    }
    function renderWarning(deadline,phase){
        const at=Number(deadline)||0;
        if(!at||at<=Date.now()||!battleVisible()){
            setHidden(nodes.warning,true);renderedWarningAt=0;paintedWarningAt=0;return;
        }
        setHidden(nodes.warning,false);
        if(at!==renderedWarningAt){
            renderedWarningAt=at;paintedWarningAt=0;nodes.warning.dataset.dueAt=String(at);nodes.warningTime.dateTime=new Date(at).toISOString();
            requestAnimationFrame(()=>requestAnimationFrame(()=>{if(renderedWarningAt===at&&!nodes.warning.hidden)paintedWarningAt=at;}));
        }
        const remaining=Math.max(0,Math.ceil((at-Date.now())/100)/10),seconds=remaining.toFixed(1).replace('.',',');
        setText(nodes.warningHelp,phase==='armed'?'Упор підготовлено до цього удару.':'Застосуйте «Упор» до удару.');
        setText(nodes.warningTime,seconds+' с');
        if(announcedWarningAt!==at&&warningVisible(at)){
            announcedWarningAt=at;
            setText(nodes.announcer,'Клара готує силовий удар. До удару '+seconds+' с. '+(phase==='armed'?'Упор уже підготовлено.':'Можна застосувати «Упор».'));
        }
    }
    function buildMedicPicker() {
        const picker = element('dialog', 'medic-picker');
        picker.dataset.medicTargets = '';
        picker.id = 'combat-medic-targets';
        picker.lang = 'uk';
        picker.setAttribute('aria-labelledby', 'medic-picker-title');
        picker.setAttribute('aria-describedby', 'medic-picker-hint');
        const heading = element('header', 'medic-picker-heading');
        const title = element('h2', '', 'Польова перев’язка');
        title.id = 'medic-picker-title';
        const charges = element('div', 'medic-picker-charges');
        nodes.pickerCharges = element('strong', 'medic-charge-count');
        nodes.chargeMarks = Array.from({ length: 2 }, () => {
            const mark = element('span', 'medic-charge-mark');
            mark.setAttribute('aria-hidden', 'true');
            mark.append(artwork('medic-charge-icon', insigniaSources.medic));
            return mark;
        });
        charges.append(nodes.pickerCharges, ...nodes.chargeMarks);
        heading.append(title, charges);
        const hint = element('p', 'medic-picker-hint', 'Оберіть пораненого. Одна перев’язка витрачає 1 дію й 1 заряд.');
        hint.id = 'medic-picker-hint';
        nodes.targetList = element('div', 'medic-picker-list');
        nodes.targetEntries = new Map();
        nodes.pickerResult = element('p', 'medic-picker-result');
        nodes.pickerResult.setAttribute('role', 'status');
        const cancel = element('button', 'medic-picker-cancel', 'Назад до бою');
        cancel.type = 'button';
        cancel.dataset.medicCancel = '';
        cancel.addEventListener('click', () => picker.close());
        picker.append(heading, hint, nodes.targetList, nodes.pickerResult, cancel);
        picker.addEventListener('close', () => {
            if (picker.open) return;
            medicVisit = null;
            if (battleVisible() && !nodes.action.hidden) nodes.actionButton.focus({preventScroll:true});
        });
        picker.addEventListener('click', event => event.stopPropagation());
        picker.addEventListener('keydown', event => event.stopPropagation());
        nodes.picker = picker;
        document.body.append(picker);
    }

    function refreshMedicTargets(battle) {
        const targets = battle.targets || [];
        const present = new Set(targets.map(target => target.id));
        for (const [id, entry] of nodes.targetEntries) {
            if (!present.has(id)) {
                entry.button.remove();
                nodes.targetEntries.delete(id);
            }
        }
        setText(nodes.pickerCharges, 'Заряди ' + battle.charges + '/2');
        nodes.chargeMarks.forEach((mark, i) => { mark.dataset.filled = String(i < battle.charges); });
        for (const target of targets) {
            let entry = nodes.targetEntries.get(target.id);
            if (!entry) {
                const button = element('button', 'medic-picker-target');
                button.type = 'button';
                button.dataset.medicTarget = target.id;
                const name = element('strong', 'medic-target-name');
                const title = element('span', 'medic-target-title');
                const threat = element('span', 'medic-target-threat', 'Ціль боса');
                title.append(name, threat);
                const vitals = element('span', 'medic-target-vitals');
                const health = element('span', 'medic-target-hp');
                const meter = element('meter', 'medic-target-meter');
                meter.setAttribute('aria-hidden', 'true');
                vitals.append(health, meter);
                const action = element('span', 'medic-target-action');
                const note = element('small', 'medic-target-note');
                const preview = element('strong', 'medic-target-preview');
                action.append(note, preview);
                button.append(title, vitals, action);
                button.addEventListener('click', () => {
                    if (medicVisit && nodes.picker.open) use({targetId:target.id, ...medicVisit});
                });
                nodes.targetList.append(button);
                entry = {button, name, threat, health, meter, note, preview};
                nodes.targetEntries.set(target.id, entry);
            }
            const threatened = battle.threat?.targetId === target.id && battle.threat.dueAt > Date.now();
            setHidden(entry.threat, !threatened);
            setText(entry.name, target.isPlayer ? 'Ви · ' + target.name : target.name);
            setText(entry.health, target.hp + '/' + target.maxHp + ' HP');
            if (entry.meter.max !== target.maxHp) entry.meter.max = target.maxHp;
            if (entry.meter.value !== target.hp) entry.meter.value = target.hp;
            const state = target.hp <= 0 ? 'down' : target.hp === target.maxHp ? 'full'
                : target.available ? 'available' : 'unavailable';
            const note = state === 'full' ? 'Здоров’я повне.' : target.available ? 'Перев’язати' : target.reason || battle.reason;
            setText(entry.note, note);
            const preview = target.preview;
            setText(entry.preview, preview ? '+' + preview.targetHealing + ' HP'
                + (preview.selfHealing ? ' · Медику +' + preview.selfHealing + ' HP' : '') : '');
            entry.button.dataset.state = state;
            entry.button.dataset.threatened = String(threatened);
            entry.button.disabled = using || !target.available;
        }
    }

    function chooseBattleTarget() {
        const battle = game()?.battle?.();
        if (battle?.id !== 'medic') { use(); return; }
        if (using || nodes.picker.open || !battleVisible()) return;
        medicVisit = {battleId:battle.battleId, expectedCharges:battle.charges};
        setText(nodes.pickerResult, '');
        refreshMedicTargets(battle);
        nodes.picker.showModal();
        nodes.picker.scrollTop = 0;
    }

    async function use(request){
        if(using||!game()?.use)return;
        using=true;setText(nodes.battleResult,'');refreshBattle();
        try {
            const result = await game().use(request);
            if (request && game()?.battle?.()?.battleId !== request.battleId) return;
            if (!result?.ok) {
                setText(request && nodes.picker.open ? nodes.pickerResult : nodes.battleResult,
                    result?.reason || 'Зараз здатність недоступна.');
            } else if (request) {
                setText(nodes.battleResult, result.message || 'Перев’язку виконано.');
                if (nodes.picker.open) nodes.picker.close();
            }
        } catch (_) {
            setText(request && nodes.picker.open ? nodes.pickerResult : nodes.battleResult,
                'Не вдалося виконати дію. Спробуйте ще раз.');
        }
        finally{using=false;refreshBattle();}
    }
    function refreshBattle(){
        const battle=game()?.battle?.({previewBandages:nodes.picker.open}),shown=Boolean(battle&&battleVisible());
        setHidden(nodes.action, !shown);
        const medic = shown && battle.id === 'medic';
        if (nodes.picker.open && (!medic || !medicVisit || battle.battleId !== medicVisit.battleId)) nodes.picker.close();
        if(!shown){renderWarning(0);setText(nodes.battleResult,'');return;}
        nodes.action.dataset.specialization=text(battle.id);nodes.action.dataset.phase=text(battle.phase);
        const iconSource = insigniaSources[battle.id];
        if (nodes.actionIcon.getAttribute('src') !== iconSource) nodes.actionIcon.src = iconSource;
        setText(nodes.actionName,medic ? battle.ability : text(battle.name)+' · '+text(battle.ability));
        setText(nodes.actionCost,medic ? 'Заряди: ' + battle.charges + '/2' : battle.cost);
        nodes.actionCost.toggleAttribute('data-medic-charges', medic);
        setText(nodes.actionReason,medic ? '' : battle.reason);
        const phase=['armed','active'].includes(battle.phase)?'Активовано':['used','spent'].includes(battle.phase)?'Використано':battle.available?'Доступно':'Недоступно';
        setText(nodes.actionState,medic ? battle.available ? 'Обрати ціль' : 'Стан загону' : phase);
        nodes.actionButton.disabled=using||(!medic&&!battle.available);nodes.actionButton.setAttribute('aria-disabled',String(nodes.actionButton.disabled));
        if (medic) {
            nodes.actionButton.setAttribute('aria-haspopup', 'dialog');
            nodes.actionButton.setAttribute('aria-controls', nodes.picker.id);
            if (nodes.picker.open) {
                if (!using && medicVisit.expectedCharges !== battle.charges) {
                    nodes.picker.close();
                    setText(nodes.battleResult, 'Кількість зарядів змінилася. Оберіть ціль знову.');
                } else refreshMedicTargets(battle);
            }
        } else {
            nodes.actionButton.removeAttribute('aria-haspopup');
            nodes.actionButton.removeAttribute('aria-controls');
        }
        nodes.actionButton.title=text(battle.reason);renderWarning(battle.warningAt,battle.phase);
    }
    function refresh(){if(!mounted)return;refreshWard();refreshBattle();}
    function tick(){refresh();clearTimeout(timer);timer=setTimeout(tick,document.hidden?800:battleVisible()?100:400);}
    function mount(){
        if(mounted)return;
        const tabs=document.querySelector('.hospital-hud .hud-tabs'),arena=document.getElementById('battle-arena-screen'),raid=document.getElementById('nurse-battle-modal');
        if(!tabs||!arena||!raid)return;
        nodes.raid=raid;
        const entry=element('button','hud-menu-tab nav-icon-btn combat-specialization-entry');entry.type='button';entry.hidden=true;entry.dataset.combatSpecializationOpen='';entry.setAttribute('aria-haspopup','dialog');entry.setAttribute('aria-controls','combat-specialization-dialog');entry.setAttribute('aria-expanded','false');
        nodes.entryCurrent=element('small','combat-specialization-entry-current');entry.append(element('span','','Спеціалізація'),nodes.entryCurrent);entry.addEventListener('click',()=>open(entry));tabs.append(entry);nodes.entry=entry;
        const dialog=element('dialog','combat-specialization-dialog');dialog.id='combat-specialization-dialog';dialog.lang='uk';dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-labelledby','combat-specialization-title');
        const sheet = element('section', 'combat-specialization-sheet');
        const header = element('header', 'combat-specialization-header');
        const heading = element('div');
        heading.append(element('p', 'combat-specialization-kicker', 'Медична картка · Палата 404'));
        const title = element('h2', '', 'Бойова спеціалізація');
        title.id = 'combat-specialization-title';
        heading.append(title);
        nodes.close = element('button', 'combat-specialization-close', '×');
        nodes.close.type = 'button';
        nodes.close.setAttribute('aria-label', 'Закрити вибір спеціалізації');
        nodes.close.addEventListener('click', close);
        nodes.selectionResult = element('p', 'combat-specialization-result');
        nodes.selectionResult.setAttribute('role', 'status');
        nodes.more = element('button', 'training-page-down', '↓');
        nodes.more.type = 'button';
        nodes.more.setAttribute('aria-label', 'Прокрутити картку нижче');
        nodes.more.title = 'Прокрутити картку нижче';
        nodes.more.addEventListener('click', () => {
            dialog.scrollBy({top: Math.max(44, dialog.clientHeight - header.offsetHeight - 12)});
        });
        header.append(heading, nodes.selectionResult, nodes.more, nodes.close);
        sheet.append(header);

        const cards = element('div', 'combat-specialization-cards');
        cards.setAttribute('role', 'group');
        cards.setAttribute('aria-label', 'Вибір спеціалізації');
        nodes.cards = {};
        for (const id of ids) {
            const button = element('button', 'combat-specialization-choice');
            button.type = 'button';
            button.dataset.combatSpecializationChoice = id;
            button.addEventListener('click', () => {
                if (game().ward().canChoose) choose(id);
                else {
                    previewId = id;
                    refreshWard(true);
                }
            });
            const name = element('strong');
            const label = element('small');
            const copy = element('span', 'training-choice-copy');
            copy.append(name, label);
            const portrait = artwork('training-choice-portrait');
            const print = element('span', 'training-choice-print');
            print.append(portrait);
            button.append(print, copy, artwork('training-choice-art', insigniaSources[id]));
            cards.append(button);
            nodes.cards[id] = {button, name, label, portrait};
        }
        sheet.append(cards);
        nodes.wardReason = element('p', 'combat-specialization-ward-reason');
        sheet.append(nodes.wardReason);

        const spread = element('div', 'training-spread');
        const study = element('aside', 'training-study');
        nodes.study = study;
        nodes.studyArt = artwork('training-study-art');
        nodes.ability = element('h3');
        nodes.abilityCost = element('p', 'training-ability-cost');
        nodes.abilityDescription = element('p', 'training-ability-description');
        nodes.abilityDescription.id = 'training-ability-description';
        nodes.studyToggle = element('button', 'training-study-toggle');
        nodes.studyToggle.type = 'button';
        nodes.studyToggle.setAttribute('aria-controls', nodes.abilityDescription.id);
        nodes.studyToggle.addEventListener('click', () => setStudyExpanded(study.dataset.expanded !== 'true'));
        setStudyExpanded(false);
        study.append(nodes.studyArt, nodes.ability, nodes.abilityCost, nodes.studyToggle, nodes.abilityDescription);

        const tree = element('section', 'training-chart');
        nodes.tree = tree;
        const chartHeader = element('div', 'training-chart-heading');
        nodes.chartTitle = element('h3');
        nodes.chartTitle.tabIndex = -1;
        nodes.balance = element('strong', 'training-balance');
        chartHeader.append(nodes.chartTitle, nodes.balance);
        nodes.map = element('div', 'training-map');
        nodes.chartIssue = element('p', 'combat-specialization-result');
        nodes.chartIssue.setAttribute('role', 'status');
        const info = element('details', 'training-sources');
        nodes.info = info;
        const summary = element('summary', '', 'Як отримати очки');
        nodes.sources = element('p', 'training-sources-totals');
        nodes.tracks = element('ul', 'training-tracks');
        info.append(summary, nodes.sources,
            element('p', '', 'Перша перемога над Кларою дає 1 очко. За кожен рівень після першого — ще 1. Також по 1 очку дає перший ранг на кожному з чотирьох тренажерів. Попередні рівні й ранги враховано.'), nodes.tracks,
            element('p', '', 'Очки спільні для всіх спеціалізацій. Витрачені очки повернути неможливо. Після зміни спеціалізації покупки зберігаються за своїм класом. У рейдах 10-го поверху діють вузли обраного класу.'));
        tree.append(chartHeader, nodes.map, nodes.chartIssue, info);
        spread.append(study, tree);
        sheet.append(spread);

        const footer = element('footer', 'training-footer');
        nodes.none = element('button', 'combat-specialization-none', 'Без спеціалізації');
        nodes.none.type = 'button';
        nodes.none.dataset.combatSpecializationChoice = 'none';
        nodes.none.addEventListener('click', () => choose(null));
        footer.append(nodes.none);
        sheet.append(footer);
        dialog.append(sheet);
        document.body.append(dialog);
        nodes.dialog = dialog;
        dialog.addEventListener('scroll', updateScrollControl, {passive:true});
        new ResizeObserver(updateScrollControl).observe(sheet);
        dialog.addEventListener('cancel',event=>{event.preventDefault();close();});dialog.addEventListener('close',()=>{entry.setAttribute('aria-expanded','false');if(!battleVisible()&&opener?.isConnected)opener.focus({preventScroll:true});opener=null;});
        dialog.addEventListener('click',event=>{const r=dialog.getBoundingClientRect();if(event.target===dialog&&(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom))close();});
        const action=element('section','combat-specialization-action');action.hidden=true;action.setAttribute('aria-label','Активна здатність спеціалізації');action.addEventListener('click',event=>event.stopPropagation());action.addEventListener('keydown',event=>{if([' ','Enter'].includes(event.key))event.stopPropagation();});
        const button=element('button','combat-specialization-use');button.type='button';button.dataset.combatSpecializationUse='';button.setAttribute('aria-describedby','combat-specialization-reason');nodes.actionIcon=artwork('combat-specialization-icon',insigniaSources.bulwark);const copy=element('span','combat-specialization-action-copy');nodes.actionName=element('strong');nodes.actionCost=element('small');copy.append(nodes.actionName,nodes.actionCost);nodes.actionState=element('span','combat-specialization-action-state');button.append(nodes.actionIcon,copy,nodes.actionState);button.addEventListener('click',event=>{event.stopPropagation();chooseBattleTarget();});nodes.actionButton=button;
        nodes.actionReason=element('p','combat-specialization-action-reason');nodes.actionReason.id='combat-specialization-reason';nodes.battleResult=element('p','combat-specialization-result');nodes.battleResult.setAttribute('role','status');action.append(button,nodes.actionReason,nodes.battleResult);arena.append(action);nodes.action=action;
        nodes.battleResult.dataset.medicFeedback = '';
        buildMedicPicker();
        const warning=element('section','combat-specialization-warning');warning.hidden=true;warning.dataset.combatSpecializationWarning='';warning.addEventListener('click',event=>event.stopPropagation());const warningCopy=element('div');nodes.warningHelp=element('p','','Застосуйте «Упор» до удару.');warningCopy.append(element('strong','','Клара готує силовий удар'),nodes.warningHelp);nodes.warningTime=element('time','combat-specialization-countdown');nodes.warningTime.dataset.combatSpecializationCountdown='';nodes.warningTime.setAttribute('aria-hidden','true');warning.append(warningCopy,nodes.warningTime);arena.append(warning);nodes.warning=warning;
        nodes.announcer=element('p','combat-specialization-announcer');nodes.announcer.setAttribute('role','alert');nodes.announcer.setAttribute('aria-atomic','true');document.body.append(nodes.announcer);
        new MutationObserver(records=>{
            if(records.some(record=>record.attributeName==='class'&&String(record.oldValue).split(/\s+/).includes('hidden')))setText(nodes.battleResult,'');
            if(battleVisible())close();refreshBattle();
        }).observe(raid,{attributes:true,attributeOldValue:true,attributeFilter:['class','hidden','style']});
        window.addEventListener('raid-counter-state',refreshBattle);
        mounted=true;tick();
    }
    globalThis.PalataCombatSpecializationUI=Object.freeze({open,close,refresh,warningVisible});
    document.addEventListener('visibilitychange',()=>{paintedWarningAt=0;renderedWarningAt=0;refresh();});
    globalThis.addEventListener('pagehide',()=>{clearTimeout(timer);close();});globalThis.addEventListener('pageshow',()=>{if(mounted)tick();});
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();
