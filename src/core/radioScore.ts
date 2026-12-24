/** The music of the three stations, written as data so it can be checked without sound. Everything here is original. */
export type Voice = 'oud' | 'bass' | 'pad' | 'lead' | 'keys' | 'dum' | 'tak' | 'kick' | 'snare' | 'hat';
export interface Note { voice: Voice; /** Semitones above the station's root; drums ignore it. */ pitch: number; volume: number; /** In steps. */ length: number }
export interface Station { name: string; /** Seconds per step. */ step: number; root: number; scale: readonly number[]; steps: number; play(step: number): Note[]; talk: readonly string[] }

const HIJAZ = [0, 1, 4, 5, 7, 8, 10], BAYATI = [0, 1.5, 3, 5, 7, 8, 10], MINOR = [0, 2, 3, 5, 7, 8, 10];
const degree = (scale: readonly number[], d: number) => scale[((d % scale.length) + scale.length) % scale.length] + 12 * Math.floor(d / scale.length);
const drum = (voice: Voice, volume: number): Note => ({ voice, pitch: 0, volume, length: 1 });
/** A dot is silence and a hyphen holds the note before it. Letters are scale degrees from `a`; capitals sit an octave higher. */
export function melody(line: string, step: number, scale: readonly number[], voice: Voice, volume: number, octave = 0): Note[] {
  const at = step % line.length, c = line[at]; if (c === '.' || c === '-') return [];
  let length = 1; while (at + length < line.length && line[at + length] === '-') length++;
  const low = c.toLowerCase(), d = low.charCodeAt(0) - 97 + (c === low ? 0 : scale.length);
  return [{ voice, pitch: degree(scale, d) + 12 * octave, volume, length }];
}
const beat = (line: string, step: number, voice: Voice, volume: number) => (line[step % line.length] === 'x' ? [drum(voice, volume)] : []);
/** Which part of a song a step belongs to. */
const part = (step: number, size: number, parts: number) => Math.floor(step / size) % parts;

const OUD = ['a-c-d-e-g-f-e---', 'e-f-e-d-c-d-b-a-', 'e-g-h-g-f-e-f-e-', 'd-c-d-e-c-b-a---'], OUD_LOW = ['a-------e-------', 'd-------a-------'];
const PARTY = ['e.ee.fe.d.c.', 'e.ee.fg.h---', 'h.hg.fe.f.g.', 'e.dc.bc.a---'], PARTY_BASS = ['a..a..e..g..', 'a..a..d..e..'];
const NIGHT_CHORDS = [[0, 2, 4, 6], [5, 7, 9, 11], [3, 5, 7, 9], [4, 6, 8, 10]], NIGHT_KEYS = ['....e.g...h.g...', '..e...d...c.....', '....g.h...j.h...', '..g...e...d.....'];

export const STATIONS: readonly Station[] = [
  { name: 'إذاعة عود السيباني', step: 0.215, root: 146.83, scale: HIJAZ, steps: 256,
    play(s) {
      const p = part(s, 16, 4), full = part(s, 64, 4) !== 0;
      return [...melody(OUD[p], s, HIJAZ, 'oud', 0.5), ...melody(OUD_LOW[p % 2], s, HIJAZ, 'oud', 0.34, -1), ...(full ? [...beat('x..x..x.', s, 'dum', 0.42), ...beat('..x..x.x', s, 'tak', 0.2)] : [])];
    },
    talk: ['معكم عود السيباني. العازف نسي الريشة، ويعزف ببطاقة البنك.', 'الأغنية الجاية إهداء من جدو إلى نفسه.', 'فاصل قصير، العازف راح يشرب قهوة.', 'وصلتنا شكوى إن العود عالي. شكرًا على المتابعة.'] },
  { name: 'كرك إف إم', step: 0.155, root: 130.81, scale: BAYATI, steps: 288,
    play(s) {
      const p = part(s, 12, 4), section = part(s, 48, 6);
      return [...(section % 3 ? melody(PARTY[p], s, BAYATI, 'lead', 0.24, 1) : []), ...melody(PARTY_BASS[p % 2], s, BAYATI, 'bass', 0.42, -1), ...beat('x.....x.....', s, 'kick', 0.6), ...beat('...x..x..x.x', s, 'tak', 0.26), ...beat('x.xx.xx.xx.x', s, 'hat', 0.09), ...(section > 2 ? beat('...x.....x..', s, 'snare', 0.24) : [])];
    },
    talk: ['كرك إف إم: الزحمة اليوم عند الدوار، والسبب واحد يسلم على ولد عمه.', 'مسابقة اليوم: كم ملعقة سكر في كوبك؟ الجواب: زيد.', 'متصل يقول ضيّع سيارته الرمادية. حيدوزو، هذا أنت؟', 'أسعار الكرك ثابتة. أسعار كل شي ثاني نعتذر.'] },
  { name: 'راديو آخر الليل', step: 0.19, root: 110, scale: MINOR, steps: 256,
    play(s) {
      const bar = part(s, 16, 4), chord = NIGHT_CHORDS[bar], full = part(s, 64, 4) !== 0;
      return [...(s % 16 === 0 ? chord.map((d): Note => ({ voice: 'pad', pitch: degree(MINOR, d) + 12, volume: 0.13, length: 15 })) : []), ...(s % 16 === 0 || s % 16 === 10 ? [{ voice: 'bass', pitch: degree(MINOR, chord[0]) - (chord[0] > 3 ? 12 : 0), volume: 0.4, length: 5 } as Note] : []), ...melody(NIGHT_KEYS[bar], s, MINOR, 'keys', 0.2, 1), ...(full ? [...beat('x......x..x.....', s, 'kick', 0.5), ...beat('....x.......x...', s, 'snare', 0.2), ...beat('x.x.x.x.x.xxx.x.', s, 'hat', 0.06)] : [])];
    },
    talk: ['راديو آخر الليل. إذا عندك محاضرة الثمانية، نام. نعرف إنك ما بتنام.', 'رسالة من عبود الدب: موه في الثلاجة؟', 'نذكركم إن بكرة أقرب مما تتخيلون.', 'الساعة متأخرة، والواجب أمس.'] },
];
