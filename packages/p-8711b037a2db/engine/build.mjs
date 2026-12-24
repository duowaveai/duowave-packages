// Снять серию — долгая задача шлюза (этап 6): сценарий (обычно — данными от Мозга, режиссёр — кодом агента), озвучка,
// звук, рендер, громкость −14 LUFS, кадр-обложка, проверки, запись в ленту, «серия готова». Ход в процентах и
// словах видит окно и карточка стола; «Отменить» обрывает работу в ближайшей точке.

import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { check } from './checks.mjs';
import { directEpisode, recordOfCode, tryEpisode } from './director.mjs';
import { Cancelled, letter, log, settings } from './host.mjs';
import { browserReady, bundleOnce, composition, finish, inTurn, poster, renderRemote, renderSound, renderVideo, still } from './render.mjs';
import { flatLook, genreTitle, isDeep, pictured, scriptOf, voiceName } from './skill.mjs';
import { currentSeries, episodeDir, episodesOf, filmOf, folder, load, nextFilm, prune, seriesDir, sweepFilms, taste, update } from './state.mjs';
import { castAtHome, castOf, castPaid, castVoice, castVoices, mergeCast, oneVoice, speaks } from './cast.mjs';
import { L, LANGUAGE_NAMES, aboutVoices } from './i18n.mjs';
import { cloudFallback, creditsAhead, gatewayVoices, noted, noteFilm, sameTimes, timesOf, voiceEpisode, voiceless } from './voice.mjs';
import { castFor } from './who.mjs';
import { keepRecord, readRecord, recordOf, recordText, truth } from './world.mjs';
import { writeEpisode } from './writer.mjs';

const write = (file, value) => writeFileSync(file, `${JSON.stringify(value, null, 1)}\n`);
const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'));

/** Сколько серий режиссёр снял сегодня — потолок в день. */
function today() {
    return new Date().toISOString().slice(0, 10);
}

/** The lines as the episode's file keeps them: whose voice it is goes along, subtitles colour what is not the narrator's. */
function spoken({ lines, radio = [], deep = [] }) {
    return lines.map((line) => {
        const role = radio.includes(line.id) ? 'radio' : deep.includes(line.id) ? 'threat' : line.speaker;
        return role ? { ...line, role } : line;
    });
}

/**
 * The episode's files from what the model or our own text gave: the lines, the picture, what it is about, the series'
 * world and record. One place for both, so an episode by our text is made of the same files as any other.
 */
function putDown({ state, series, n, id, dir, after, wish, written }) {
    write(join(dir, `voice.${state.lang}.json`), { lang: state.lang, lines: spoken(written) });
    write(join(dir, 'data.json'), { id, series: series.id, n, lang: state.lang, ...pictured(written.data, series.look, series.story) });
    write(join(dir, 'episode.json'), {
        id,
        series: series.id,
        n,
        lang: state.lang,
        look: series.look,
        mode: 'data',
        direction: genreTitle(written.marks?.genre ?? series.marks?.genre, state.lang) || (series.direction ?? ''),
        ...written.info,
        after: after ? { id: after.id, chosen: after.chosen } : undefined,
        radio: written.radio,
        deep: written.deep,
        // Сценарий готов: сорвётся дальше (голос, рисование) — вторая попытка с той же развилкой его не пишет заново.
        scripted: { at: new Date().toISOString(), after: after?.id ?? null, chosen: after?.chosen ?? null, wish: wish ?? null, marks: written.marks ?? {}, seriesTitle: n === 1 ? written.series?.title || written.info.title || null : null },
    });
    // Мир сериала: в первой серии — пять строк, потом по строке-две после каждой.
    const worldFile = join(seriesDir(series.id), 'world.md');
    mkdirSync(seriesDir(series.id), { recursive: true });
    if (n === 1 && written.series?.world) writeFileSync(worldFile, `${String(written.series.world).trim()}\n`);
    if (written.worldAdd) appendFileSync(worldFile, `- ${n}: ${written.worldAdd.trim()}\n`);
    keepRecord(series.id, id, written.record);
    return { tokens: written.tokens ?? null, model: written.model ?? null, marks: written.marks ?? {}, seriesTitle: n === 1 ? written.series?.title || written.info.title : null };
}

/** What is true in a series before its episode `n`; null: it was begun before the Feed kept a record. */
function knownTo(series, n) {
    const record = readRecord(series);
    return n > 1 && !record ? null : truth(record, n);
}

/** Серия обычным режимом: файлы серии из ответа Мозга. */
async function asData({ state, series, n, id, dir, after, wish, world, task }) {
    // Память — только когда человек её включил; связь с памятью шлюз спросит у владельца «да» сам.
    let interests = [];
    if (state.memory) {
        try {
            interests = (await letter('system/memory', 'interests')).interests ?? [];
        } catch (error) {
            log('warn', `память: ${error.message}`);
        }
    }
    // The code finds a voice for everybody by who they are (castFor). The model is asked only when the person said something
    // about voices: then it knows whom they meant.
    const cast = castOf(series, state.voice);
    const choosing = aboutVoices(n === 1 ? `${series.pitch ?? ''} ${wish ?? ''}` : wish);
    // Only voices that speak the story's language (a cloud voice speaks any): a German story never gets a Russian voice.
    const voices = choosing ? (await gatewayVoices().catch((error) => (log('info', `голоса для состава: ${error.message}`), []))).filter((voice) => speaks(voice, state.lang)) : [];
    // Ответ модели сразу проверяет библиотека картинки: её слова об ошибке идут модели во вторую попытку.
    const serveUrl = await bundleOnce();
    const check = async (episode) => {
        const data = { id, series: series.id, n, lang: state.lang, ...pictured(episode.data, series.look, series.story) };
        // Библиотека читает реплики серии из её папки: они должны лежать там до проверки.
        write(join(dir, `voice.${state.lang}.json`), { lang: state.lang, lines: spoken(episode) });
        try {
            await composition(serveUrl, 'data', { episode: data });
        } catch (error) {
            throw new Error(`the picture cannot be made of it: ${String(error.message ?? error).slice(0, 600)}`);
        }
    };
    const written = await writeEpisode({
        check,
        interests,
        model: state.model,
        signal: task?.signal,
        state,
        series,
        world,
        known: knownTo(series.id, n),
        n,
        after,
        look: series.look,
        lang: state.lang,
        pitch: series.pitch,
        wish,
        cast: choosing ? cast : null,
        voices,
    });
    if (written.cast) {
        update((fresh) => {
            const own = fresh.series.find((one) => one.id === series.id);
            if (own) own.cast = mergeCast(own.cast, written.cast);
        });
        log('info', `состав голосов «${series.title ?? series.id}»: ${castVoices(castOf({ cast: mergeCast(series.cast, written.cast) }, state.voice)).map((voice) => voice.title).join(', ')}`);
    }
    return putDown({ state, series, n, id, dir, after, wish, written });
}

/**
 * The first episode of a story whose text is ours (skill/stories): the model is not asked, so it is ready sooner and
 * needs no model at all. Null: no such text in this language, or the person said something of their own.
 */
function asOurs({ state, series, n, id, dir, wish }) {
    if (n !== 1 || wish || !series.story) return null;
    const written = scriptOf(series.story, state.lang);
    if (!written) return null;
    log('info', `серия ${id}: свой текст истории «${series.story}» — модель не зову`);
    const { record } = recordOf(written.record, { state: truth(null), n, lines: written.lines, aloud: [...written.radio, ...written.deep] });
    return putDown({ state, series, n, id, dir, after: null, wish, written: { ...written, record } });
}

/** What an episode by code brings goes into the record of its series, its speakers get the names the record knows. */
function rememberCode(id, dir) {
    const own = recordOfCode(id);
    if (!own) return;
    if (own.problems.length) log('info', `the record of ${id} without what did not fit: ${own.problems.join('; ')}`);
    write(join(dir, `voice.${own.voice.lang}.json`), { ...own.voice, lines: own.voice.lines.map((line) => (line.speaker && !line.role ? { ...line, role: line.speaker } : line)) });
    keepRecord(own.series, id, own.record);
}

/** An episode by the director: the agent writes the files, the engine tries whether they come together. Two attempts. */
async function asDirector({ state, series, n, id, dir, after, wish, world, task }) {
    const previous = episodesOf(state, series.id)
        .map((episode) => `Episode ${episode.n}: ${episode.logline}`)
        .join('\n');
    let wrong = null;
    const known = knownTo(series.id, n);
    // The library of the director's code is flat scenes: a series in a look with depth goes on in the flat one it has.
    const look = isDeep(series.look) ? flatLook(series.story) : series.look;
    for (let attempt = 1; attempt <= 2; attempt++) {
        await task.step(4 + attempt * 6, attempt === 1 ? L('Режиссёр пишет серию', 'The director is writing the episode') : L('Режиссёр пробует ещё раз', 'The director tries again'));
        try {
            const answer = await directEpisode({ id, series, n, look, lang: state.lang, pitch: series.pitch, world, known: known && recordText(known), previous, taste: taste(state), wish, after, wrong, model: state.model, signal: task.signal });
            // What the agent says is not enough: the engine puts the episode together itself.
            const tried = existsSync(join(dir, `voice.${state.lang}.json`)) ? await tryEpisode(id) : { ok: false, text: `there is no episodes/${id}/voice.${state.lang}.json` };
            if (tried.ok) {
                const info = readJson(join(dir, 'episode.json'));
                write(join(dir, 'episode.json'), { ...info, id, series: series.id, n, lang: state.lang, look: info.look ?? look, mode: 'code', after: after ? { id: after.id, chosen: after.chosen } : undefined });
                rememberCode(id, dir);
                return { tokens: null, model: null, steps: answer.steps };
            }
            wrong = tried.text;
            log('warn', `режиссёр, попытка ${attempt}: ${wrong}`);
        } catch (error) {
            // «Стоп» — без второй попытки и без «обычного режима» вместо неё.
            if (error instanceof Cancelled || task.cancelled) throw new Cancelled();
            log('warn', `режиссёр, попытка ${attempt}: ${error.message}`);
        }
    }
    return null;
}

/**
 * Голос серии для окна и поста: рассказчик, а если кто-то из состава только для себя — он (его и называет предупреждение
 * «только для себя» в «Поделиться»); публиковать можно, когда можно всем.
 */
function episodeVoice(cast) {
    const voices = castVoices(cast);
    const blocking = voices.find((voice) => voice.kind !== 'recording' && !voice.publish);
    const shown = blocking ?? cast.narrator;
    return { id: shown.id, title: shown.title, license: shown.license, publish: !blocking, kind: shown.kind };
}

/**
 * Состав для переозвучки голосом `voice`: рассказчик — он; кто в составе только для себя, уступает место другим, если
 * сам `voice` можно публиковать. Своя запись читает всё сама.
 */
function revoiceCast(series, voice) {
    if (voice.kind === 'recording') return oneVoice(voice);
    const narrator = castVoice(voice);
    const stored = series?.cast ?? {};
    // Голос, который можно публиковать, заменяет тех, кого нельзя; иначе состав остаётся как был.
    const keep = (one) => (one && (one.publish || !narrator.publish) ? castVoice(one) : null);
    return {
        narrator,
        second: keep(stored.second) ?? oneVoice(narrator).second,
        characters: Object.fromEntries(Object.entries(stored.characters ?? {}).flatMap(([name, one]) => (keep(one) ? [[name, keep(one)]] : []))),
    };
}

/**
 * Voices an episode that is there once more and puts the new sound into it: with another narrator or a recording of one's
 * own (`voice`, the window «Поделиться»), or, without `voice`, by the cast of the series as it is now, when somebody got
 * another voice. The words are the same. The film with the former voices plays until the new one is ready.
 */
export async function revoice(task, { id, voice = null }) {
    const state = load();
    const episode = state.episodes.find((one) => one.id === id);
    if (!episode) throw new Error(L('нет серии {id}', 'no episode {id}', { id }));
    const dir = episodeDir(id);
    const info = readJson(join(dir, 'episode.json'));
    const lang = info.lang ?? episode.lang ?? 'ru';
    // A voice that does not speak the episode's language would read it with another tongue's sounds.
    if (voice && voice.kind !== 'recording' && !speaks(voice, lang)) {
        throw new Error(L('голос {voice} не говорит на языке «{language}»', 'the voice {voice} does not speak {language}', { voice: voiceName(voice), language: LANGUAGE_NAMES[lang] ?? lang }));
    }
    const mine = voice?.kind === 'recording';
    const series = state.series.find((one) => one.id === episode.series) ?? { id: episode.series };
    let cast = voice ? revoiceCast(series, voice) : castOf(series, state.voice);
    await task.step(3, mine ? L('Ставлю вашу запись', 'Putting in your recording') : L('Переозвучиваю', 'Re-voicing'));
    if (!mine) {
        // Its pair and the characters may be gone from the computer since the episode was shot.
        const list = await gatewayVoices().catch(() => null);
        const here = castAtHome(cast, lang, list);
        if (here.lacks === 'language') throw new Error(L('голоса на языке «{language}» на компьютере нет', 'no voice on the computer speaks {language}', { language: LANGUAGE_NAMES[lang] ?? lang }));
        cast = here.cast ?? cast;
        const publish = voice && cast.narrator.publish;
        const { lines } = readJson(join(dir, `voice.${lang}.json`));
        cast = await castFor({ info, lines, series, lang, cast, list, keep: !voice, only: (one) => !publish || one.publish }).catch((error) => (log('info', `voices by roles: ${error.message}`), cast));
    }
    const former = filmOf(episode);
    // A film of an earlier version has no note: what is on the disk now is what it was made of.
    if (former && !noted(former)) noteFilm(former, dir, lang);
    // The times the picture there is was drawn for.
    const before = timesOf(dir, lang, former);
    // What was said by the same voices stays; a new recording of one's own has the same name, so all of it is put in anew.
    if (mine) rmSync(join(dir, 'audio'), { recursive: true, force: true });
    let credits;
    try {
        credits = await voiceEpisode(dir, info, cast, { progress: (share, text) => task.tick(3 + share * 30, text) });
    } catch (error) {
        // Голосов компьютера нет, а у шлюза есть облачный голос (ключ ElevenLabs в пульте) — озвучивает он и остаётся
        // голосом «Ленты» (как в съёмке).
        if (error instanceof Cancelled || !(await voiceless(error))) throw error;
        const cloud = await cloudFallback();
        if (!cloud) throw error;
        cast = oneVoice(cloud);
        update((fresh) => {
            fresh.voice = cloud;
        });
        await task.step(5, L('Озвучиваю облачным голосом: {title}', 'Voicing with a cloud voice: {title}', { title: cloud.title }));
        credits = await voiceEpisode(dir, info, cast, { progress: (share, text) => task.tick(5 + share * 28, text) });
    }
    if (task.cancelled) throw new Cancelled();
    const mode = info.mode === 'code' ? 'code' : 'data';
    const serveUrl = await bundleOnce((share) => task.tick(34 + share * 6, L('Готовлю картинку', 'Preparing the picture')), mode === 'code' ? id : null);
    const file = `episodes/${id}/${nextFilm(episode)}`;
    const out = join(folder(), file);
    const props = mode === 'data' ? { episode: readJson(join(dir, 'data.json')) } : {};
    const waiting = () => task.tick(40, L('Жду: дорисовывается копия для отправки', 'Waiting: the copy to send is being drawn'));
    // Every word stands where it stood: the film keeps its picture and gets another sound.
    const same = sameTimes(before, timesOf(dir, lang)) && !episode.silent && !!former;
    const raw = join(dir, same ? 'raw.wav' : 'raw.mp4');
    const comp = same
        ? await renderSound(serveUrl, mode === 'data' ? 'data' : id, props, raw, { progress: (share) => task.tick(40 + share * 50, L('Ставлю новый голос', 'Putting in the new voice')), cancelled: () => task.cancelled, sounds: dir, waiting })
        : await renderVideo(serveUrl, mode === 'data' ? 'data' : id, props, raw, {
              progress: (share) => task.tick(40 + share * 50, L('Рисую серию заново, {percent} %', 'Drawing the episode again, {percent} %', { percent: Math.round(share * 100) })),
              cancelled: () => task.cancelled,
              sounds: dir,
              waiting,
          });
    if (task.cancelled) throw new Cancelled();
    await task.step(92, L('Свожу громкость', 'Evening out the loudness'));
    const { silent } = await finish(raw, out, same ? { picture: former } : {});
    rmSync(raw, { force: true });
    noteFilm(out, dir, lang);
    if (!same) await pictures(out, dir, comp?.props?.choiceAt);
    const checked = await check(out, { dir, lang, dark: comp?.props?.ends });
    const kept = mine ? { id: voice.id, title: voice.title, license: voice.license, publish: true, kind: voice.kind } : episodeVoice(cast);
    update((fresh) => {
        const own = fresh.episodes.find((one) => one.id === id);
        if (!own) return;
        Object.assign(own, { file, archived: false, voice: kept, voices: mine ? [kept] : castVoices(cast), durationSec: checked.durationSec, checks: checked.checks, choiceAt: comp?.props?.choiceAt ?? own.choiceAt, branchTimes: comp?.props?.branchTimes ?? own.branchTimes });
        if (!same) Object.assign(own, { look: comp?.props?.episode?.look ?? own.look, still: `episodes/${id}/still.jpg` });
        // Был немым черновиком — теперь с голосом: пометка и слова о черновике уходят.
        own.silent = silent;
        if (typeof own.note === 'string' && own.draftNote) own.note = own.note.replace(own.draftNote, '').trim() || null;
        else if (typeof own.note === 'string') own.note = own.note.replace(/\s*(Немой черновик|Silent draft):[^]*$/, '').trim() || null;
        own.draftNote = null;
        own.credits = (own.credits ?? 0) + credits;
        fresh.budget.spentCredits += credits;
    });
    // The former film goes when nothing is being drawn of it: a copy to send may be on its way.
    inTurn(() => sweepFilms(id, file)).catch((error) => log('warn', `the former film of ${id}: ${error.message}`));
    return { id, voice: kept };
}

/** The two pictures of a film: its fork, for a card to send, and the story itself. */
const pictures = (film, dir, choiceAt) => Promise.all([poster(film, join(dir, 'poster.jpg')), still(film, join(dir, 'still.jpg'), choiceAt)]);

/**
 * Отрендерить серию, файлы которой уже лежат в её папке (data.json или code/, реплики; озвучка — если есть, иначе
 * немой черновик): проверка библиотеки и рендера без модели и голосов. Разработчику — `node engine/cli.mjs render <id>`.
 */
export async function renderPrepared(id, { progress = () => {} } = {}) {
    const dir = episodeDir(id);
    const info = readJson(join(dir, 'episode.json'));
    await browserReady((share, text) => progress(share * 0.05, text));
    const mode = info.mode === 'code' ? 'code' : 'data';
    const serveUrl = await bundleOnce((share) => progress(0.05 + share * 0.1, L('Готовлю картинку', 'Preparing the picture')), mode === 'code' ? id : null);
    const raw = join(dir, 'raw.mp4');
    const props = mode === 'data' ? { episode: readJson(join(dir, 'data.json')) } : {};
    const started = Date.now();
    const comp = await renderVideo(serveUrl, mode === 'data' ? 'data' : id, props, raw, { progress: (share) => progress(0.15 + share * 0.8, L('Рисую', 'Drawing')), sounds: dir });
    const seconds = (Date.now() - started) / 1000;
    const out = join(dir, 'episode.mp4');
    const { silent } = await finish(raw, out);
    rmSync(raw, { force: true });
    noteFilm(out, dir, info.lang ?? load().lang);
    await pictures(out, dir, comp.props?.choiceAt);
    const checked = await check(out, { dir, lang: info.lang ?? load().lang, dark: comp?.props?.ends });
    return { id, frames: comp.durationInFrames, renderSeconds: seconds, fps: comp.durationInFrames / seconds, silent, choiceAt: comp.props?.choiceAt ?? null, branchTimes: comp.props?.branchTimes ?? null, checks: checked.checks };
}

/**
 * Сценарий прошлой попытки той же серии, если он цел и написан для той же развилки и пожелания: модель второй раз
 * не платится. Иначе — null, и серия пишется с чистого листа.
 */
function scripted(dir, { after, wish, lang }) {
    const file = join(dir, 'episode.json');
    if (!existsSync(file) || !existsSync(join(dir, 'data.json')) || !existsSync(join(dir, `voice.${lang}.json`))) return null;
    let info;
    try {
        info = readJson(file);
    } catch {
        return null;
    }
    const mark = info.scripted;
    if (!mark || info.mode !== 'data') return null;
    if ((mark.after ?? null) !== (after?.id ?? null) || (mark.chosen ?? null) !== (after?.chosen ?? null) || (mark.wish ?? null) !== (wish ?? null)) return null;
    return { tokens: null, model: null, marks: mark.marks ?? {}, seriesTitle: mark.seriesTitle ?? null };
}

/**
 * Снять следующую серию сериала `series` (без него — того, что смотрят). `mode` overrules the feed's own: a trial is made
 * the usual way, whatever a person chose for their series.
 */
export async function shoot(task, { series: of, wish: asked, prepared, mode: way } = {}) {
    const state = load();
    // Серия, которую код уже написал (свой Claude Code через MCP): её id и номер — из её описания.
    const ready = prepared ? readJson(join(episodeDir(prepared), 'episode.json')) : null;
    const series = state.series.find((one) => one.id === (of ?? ready?.series ?? prepared?.replace(/-\d+$/, ''))) ?? currentSeries(state);
    if (!series) throw new Error(L('сериала ещё нет, сначала откройте «Ленту»', 'there is no series yet, open the Feed first'));
    const all = episodesOf(state, series.id);
    const last = all.at(-1);
    // What was said for the next episode while the last one was watched.
    const wish = asked ?? series.wish;
    const n = ready?.n ?? (last?.n ?? 0) + 1;
    const id = prepared || `${series.id}-${String(n).padStart(2, '0')}`;
    const after = last?.choice ? { id: last.id, n: last.n, q: last.choice.q, chosen: last.chosen ?? null } : null;
    const dir = episodeDir(id);
    let mode = prepared ? 'prepared' : (way ?? state.mode) === 'director' ? 'director' : 'data';
    // Прошлая попытка той же серии сорвалась после сценария (не было голоса, «Стоп» на рисовании) — сценарий берём её.
    const kept = mode === 'data' ? scripted(dir, { after, wish, lang: state.lang }) : null;
    if (!prepared && !kept) {
        rmSync(dir, { recursive: true, force: true });
        mkdirSync(dir, { recursive: true });
    }
    const worldFile = join(seriesDir(series.id), 'world.md');
    const world = existsSync(worldFile) ? readFileSync(worldFile, 'utf8') : '';
    const options = await settings();
    const perDay = Number(options.directorPerDay ?? 5);
    let note = null;
    if (mode === 'director' && state.budget.day === today() && state.budget.episodesToday >= perDay) {
        mode = 'data';
        note = L('Режиссёр сегодня уже снял {perDay} серий, это предел на день. Эта снята обычным режимом.', 'The director has already shot {perDay} episodes today, the most for a day. This one was shot in normal mode.', { perDay });
    }
    await task.step(2, L('Пишу серию', 'Writing the episode'));
    let written = null;
    if (mode === 'director') {
        // Режиссёр пишет до 20 минут: ход ползёт, «Стоп» слышен сразу.
        const beat = task.waiting(10, 22, L('Режиссёр пишет серию', 'The director is writing the episode'), 600);
        try {
            written = await asDirector({ state, series, n, id, dir, after, wish, world, task });
        } finally {
            beat();
        }
        if (!written) {
            mode = 'data';
            // What the director left goes: this episode is made of data now.
            rmSync(join(dir, 'code'), { recursive: true, force: true });
            note = L('Режиссёр сорвался дважды, поэтому эту серию сняли обычным режимом.', 'The director failed twice, so this episode was shot in normal mode.');
        }
    }
    const ours = mode === 'data' && !kept ? asOurs({ state, series, n, id, dir, wish }) : null;
    if (mode === 'data' && kept) {
        written = kept;
        log('info', `серия ${id}: сценарий прошлой попытки цел — модель не зову`);
        await task.step(22, L('Сценарий уже написан, беру его', 'The script is already written, taking it'));
    } else if (ours) {
        written = ours;
        await task.step(22, L('Текст первой серии готов', 'The first episode’s text is ready'));
    } else if (mode === 'data') {
        // Модель пишет сценарий минуту-две: ход ползёт, «Стоп» слышен сразу, а не когда она допишет.
        const beat = task.waiting(2, 22, L('Пишу серию: модель думает', 'Writing the episode: the model is thinking'), 90);
        try {
            written = await asData({ state, series, n, id, dir, after, wish, world, task });
        } finally {
            beat();
        }
    }
    if (mode === 'prepared') {
        if (!existsSync(join(dir, 'code', 'Episode.tsx'))) throw new Error(`there is no episodes/${id}/code/Episode.tsx`);
        rememberCode(id, dir);
        mode = 'director';
    }
    const info = readJson(join(dir, 'episode.json'));
    await task.step(24, L('Озвучиваю', 'Voicing'));
    // The series' cast as it is after the script (the model may have chosen it), then as this home can voice it now. One
    // rule for every language: a voice that does not speak the story's language never reads it.
    const now = load();
    const wanted = castOf(now.series.find((one) => one.id === series.id) ?? series, now.voice);
    const list = await gatewayVoices().catch(() => null);
    const here = castAtHome(wanted, state.lang, list);
    let cast = here.cast ?? wanted;
    let voice = cast.narrator;
    let lacks = here.lacks;
    let credits;
    let draft = false;
    let draftNote = null;
    /** Subtitles without a voice: the episode is whole all the same, and «Озвучить» gives it a voice later. */
    const goSilent = async (why, step) => {
        draft = true;
        draftNote = why;
        note = [note, draftNote].filter(Boolean).join(' ');
        await task.step(26, step);
        credits = await voiceEpisode(dir, info, voice, { silent: true, progress: (share, text) => task.tick(26 + share * 18, text) });
    };
    if (!lacks) {
        if (voice.id !== wanted.narrator?.id) {
            log('info', `серия ${id}: голоса ${wanted.narrator?.id} здесь нет или он не говорит на ${state.lang}, читает ${voice.id}`);
            // The Feed's own voice gives way for good, so the settings show who really reads.
            if (wanted.narrator?.id === now.voice?.id) update((fresh) => void (fresh.voice = voice));
        }
        // Everybody who speaks gets a voice of their own. It is a care for the ear: when it fails, the episode goes on.
        cast = await castFor({ info, lines: readJson(join(dir, `voice.${state.lang}.json`)).lines, series, lang: state.lang, cast, list }).catch((error) => (log('warn', `voices by roles: ${error.message}`), cast));
        if (castPaid(cast)) {
            const ahead = creditsAhead(dir, info, cast);
            if (ahead > state.budget.perEpisodeCredits) {
                throw new Error(L('озвучка займёт около {ahead} знаков платного голоса, это больше предела на серию ({perEpisodeCredits})', 'voicing would take about {ahead} characters of a paid voice, more than the most for an episode ({perEpisodeCredits})', { ahead, perEpisodeCredits: state.budget.perEpisodeCredits }));
            }
        }
        try {
            credits = await voiceEpisode(dir, info, cast, { progress: (share, text) => task.tick(24 + share * 20, text) });
        } catch (error) {
            if (error instanceof Cancelled || !(await voiceless(error))) throw error;
            lacks = 'voice';
        }
    }
    if (lacks === 'voice') {
        // Голосов компьютера нет. У шлюза есть облачный голос (ключ ElevenLabs в пульте) — серию озвучивает он, и его
        // голос остаётся голосом «Ленты»: сервер голоса тогда не нужен вовсе.
        const cloud = await cloudFallback();
        const fits = cloud && (!cloud.paid || creditsAhead(dir, info, oneVoice(cloud)) <= state.budget.perEpisodeCredits);
        if (fits) {
            voice = cloud;
            cast = oneVoice(cloud);
            update((fresh) => {
                fresh.voice = cloud;
            });
            note = [note, L('Голоса на компьютере нет, серию прочитал облачный голос: {title}. Теперь это голос «Ленты».', 'There is no voice on the computer, so a cloud voice read the episode: {title}. It is the Feed’s voice now.', { title: voiceName(voice) })].filter(Boolean).join(' ');
            log('info', `серия ${id}: голосов компьютера нет — озвучивает облачный голос (${voice.title})`);
            await task.step(26, L('Озвучиваю облачным голосом: {title}', 'Voicing with a cloud voice: {title}', { title: voiceName(voice) }));
            credits = await voiceEpisode(dir, info, cast, { progress: (share, text) => task.tick(26 + share * 18, text) });
        } else {
            // Голосов нет совсем: серия всё равно собирается — немым черновиком, с фоном и субтитрами; голос ей даст
            // «Озвучить», когда он появится. Сценарий и деньги на модель не пропадают.
            log('warn', `серия ${id}: голосов нет — немой черновик`);
            await goSilent(
                L('На этом компьютере нет голосов, поэтому серия вышла без озвучки. Добавьте голос в настройках и нажмите «Озвучить серию».', 'There are no voices on this computer, so the episode came out silent. Add a voice in the settings and press “Voice the episode”.'),
                L('Голосов нет, собираю серию без озвучки', 'No voices, putting the episode together without one'),
            );
        }
    } else if (lacks === 'language') {
        // There are voices, none speaks the story's language: subtitles only, no error (owner's decision 12.12).
        log('info', `серия ${id}: нет голоса на языке ${state.lang} — субтитры без голоса`);
        await goSilent(
            L('Голоса на языке «{language}» пока нет, поэтому серия идёт с субтитрами. Когда голос появится, нажмите «Озвучить серию».', 'There is no voice for this language yet ({language}), so the episode has subtitles. When there is one, press “Voice the episode”.', { language: LANGUAGE_NAMES[state.lang] ?? state.lang }),
            L('Голоса на этом языке нет, будут субтитры', 'No voice in this language, there will be subtitles'),
        );
    }
    if (task.cancelled) throw new Cancelled();
    const raw = join(dir, 'raw.mp4');
    let comp;
    if (options.renderServer) {
        // Свой сервер рендера (этап 10): картинку рисует он, громкость и проверки — здесь.
        comp = await renderRemote(options.renderServer, options.renderKey ?? '', dir, id, mode === 'data' ? 'data' : 'code', raw, {
            progress: (share, text) => task.tick(46 + share * 46, text),
        });
    } else {
        await browserReady((share, text) => task.tick(46 + share * 3, text));
        const serveUrl = await bundleOnce((share) => task.tick(49 + share * 5, L('Готовлю картинку', 'Preparing the picture')), mode === 'data' ? null : id);
        await task.step(55, L('Рисую серию', 'Drawing the episode'));
        const props = mode === 'data' ? { episode: readJson(join(dir, 'data.json')) } : {};
        comp = await renderVideo(serveUrl, mode === 'data' ? 'data' : id, props, raw, {
            progress: (share) => task.tick(55 + share * 37, L('Рисую серию, {percent} %', 'Drawing the episode, {percent} %', { percent: Math.round(share * 100) })),
            cancelled: () => task.cancelled,
            sounds: dir,
            waiting: () => task.tick(55, L('Жду: дорисовывается копия для отправки', 'Waiting: the copy to send is being drawn')),
        });
    }
    if (task.cancelled) throw new Cancelled();
    await task.step(93, L('Свожу громкость', 'Evening out the loudness'));
    const out = join(dir, 'episode.mp4');
    const { silent } = await finish(raw, out);
    rmSync(raw, { force: true });
    noteFilm(out, dir, state.lang);
    await pictures(out, dir, comp?.props?.choiceAt);
    await task.step(97, L('Проверяю', 'Checking'));
    const checked = await check(out, { dir, lang: state.lang, dark: comp?.props?.ends });
    const lines = readJson(join(dir, `voice.${state.lang}.json`)).lines;
    const episode = {
        id,
        series: series.id,
        n,
        lang: state.lang,
        title: info.title,
        name: String(info.name ?? '').trim().slice(0, 40) || null,
        logline: info.logline,
        direction: info.direction,
        // A computer that could not draw the depth has drawn the flat look of the episode: that is the look it has.
        look: comp?.props?.episode?.look ?? info.look ?? series.look,
        mode,
        choice: info.choice ?? null,
        after: info.after ?? null,
        file: `episodes/${id}/episode.mp4`,
        poster: `episodes/${id}/poster.jpg`,
        still: `episodes/${id}/still.jpg`,
        durationSec: checked.durationSec,
        checks: checked.checks,
        credits,
        tokens: written?.tokens ?? null,
        voice: draft ? { id: 'silent', title: L('без голоса', 'no voice'), license: null, publish: true, kind: 'silent' } : episodeVoice(cast),
        voices: draft ? [] : castVoices(cast),
        silent: silent || draft,
        builtAt: new Date().toISOString(),
        choiceAt: comp?.props?.choiceAt ?? null,
        branchTimes: comp?.props?.branchTimes ?? null,
        wrong: mode === 'data' ? (readJson(join(dir, 'data.json')).branches?.wrong ?? null) : (info.wrong ?? null),
        linesText: lines.map((line) => line.text).join(' ').slice(0, 1500),
        note,
        draftNote,
    };
    update((fresh) => {
        fresh.episodes = [...fresh.episodes.filter((one) => one.id !== id), episode];
        const own = fresh.series.find((one) => one.id === series.id);
        if (own && written?.seriesTitle) own.title = written.seriesTitle;
        if (own?.wish === wish) delete own.wish;
        // A story of the person's own: what the model says it turned out to be, the taste counts by it.
        if (own && n === 1) own.marks = { ...written?.marks, ...own.marks };
        if (own && !own.direction) own.direction = info.direction ?? '';
        if (written?.model) fresh.lastModel = written.model;
        fresh.budget.spentCredits += credits;
        if (written?.tokens) {
            fresh.budget.tokensIn += written.tokens.input ?? 0;
            fresh.budget.tokensOut += written.tokens.output ?? 0;
        }
        if (mode === 'director') {
            if (fresh.budget.day !== today()) Object.assign(fresh.budget, { day: today(), episodesToday: 0 });
            fresh.budget.episodesToday += 1;
        }
        prune(fresh);
    });
    return { id, n, title: episode.title, logline: episode.logline, note };
}
