import type { Look } from '../entities/character';

export type HomieId = 'tannah' | 'abboud' | 'arees' | 'jaddo' | 'abufarah';
export type SpeakerId = HomieId | 'haidozo' | 'prof' | 'karak' | 'police' | 'mechanic' | 'racer' | 'layan' | 'wadha' | 'uncle' | 'mother' | 'father' | 'guide' | 'recruiter' | 'kid';
export const NAMES: Record<SpeakerId, string> = { haidozo: 'حيدوزو', tannah: 'طناح', abboud: 'عبود الدب', arees: 'عريس الجنة', jaddo: 'جدو', abufarah: 'ابو فرح', prof: 'الدكتور صارم', karak: 'راعي الكرك', police: 'شرطي المرور', mechanic: 'الأسطى', racer: 'مازن تيربو', layan: 'ليان', wadha: 'وضحى', uncle: 'العم سالم', mother: 'أم حيدوزو', father: 'أبو حيدوزو', guide: 'المرشدة مزون', recruiter: 'الأستاذة عايدة', kid: 'ولد الجيران' };
export const LOOKS: Record<Exclude<SpeakerId, 'haidozo' | 'police' | 'layan' | 'kid'>, Look> = {
  tannah: { face: 'slim', outfit: 'track', headgear: 'none', robe: '#ffffff', accent: '#1f5f8b', skin: '#a9714f', width: 1.12, height: 1.04, beard: 'short' },
  abboud: { face: 'courier', outfit: 'hoodie', headgear: 'kumma', robe: '#ffffff', accent: '#3a7d44', skin: '#c69a76', width: 1.65, height: 1.02, beard: 'full' },
  arees: { face: 'calm', outfit: 'denim', headgear: 'capback', robe: '#ffffff', accent: '#1b1c1f', skin: '#b27a57', width: 1, height: 1.03, beard: 'short' },
  jaddo: { face: 'stern', headgear: 'massar', robe: '#e2d3b5', accent: '#a5552a', skin: '#9c6847', width: 0.98, height: 0.98, beard: 'full' },
  abufarah: { face: 'sharp', outfit: 'polo', headgear: 'kumma', robe: '#ffffff', accent: '#d08a1e', skin: '#b27a57', width: 1.15, height: 0.99, beard: 'short', glasses: true },
  prof: { face: 'gardener', headgear: 'massar', robe: '#ffffff', accent: '#23395b', skin: '#a9714f', width: 1.05, height: 1.04, beard: 'grey', glasses: true },
  karak: { face: 'haidozo', outfit: 'kurta', headgear: 'cap', robe: '#7c8f63', accent: '#c8451b', skin: '#8a5a3c', width: 1.1, height: 0.97, beard: 'short' },
  racer: { face: 'young', outfit: 'kurta', headgear: 'cap', robe: '#e2a615', accent: '#1b1c1f', skin: '#a9714f', width: 0.9, height: 1.03, beard: 'short' },
  /** Race mechanic and rally driver, 29. */
  wadha: { face: 'layla', outfit: 'site', headgear: 'hijab', robe: '#3a3f47', accent: '#8c1c2f', skin: '#b98260', width: 0.9, height: 0.99 },
  uncle: { face: 'uncle', headgear: 'massar', robe: '#f4f0e6', accent: '#5a3d7a', skin: '#a9714f', width: 1.1, beard: 'grey' },
  /** From a village near Nizwa. */
  mother: { face: 'ruqa', outfit: 'tunic', headgear: 'hijab', robe: '#1f6a5c', accent: '#d0561b', skin: '#a9714f', width: 1.02, height: 0.93 },
  father: { face: 'old', headgear: 'massar', robe: '#ffffff', accent: '#8d8674', skin: '#9c6847', width: 1, height: 0.99, beard: 'grey' },
  /** Licensed tour guide, 34. */
  guide: { face: 'salma', outfit: 'cardigan', headgear: 'hijab', robe: '#a3552f', accent: '#e9dcc3', skin: '#b98260', width: 0.92, height: 0.97 },
  /** Hires people for a company, 46. */
  recruiter: { face: 'hind', outfit: 'suit', headgear: 'hijab', robe: '#2f3d55', accent: '#c9ccd2', skin: '#c4936f', width: 0.96, height: 0.98, glasses: true },
  mechanic: { face: 'calm', outfit: 'kurta', headgear: 'cap', robe: '#33506b', accent: '#1d2b38', skin: '#936141', width: 1.1, beard: 'full' },
};
export const HOMIES: HomieId[] = ['tannah', 'abboud', 'arees', 'jaddo', 'abufarah'];
/** Hidden until the story brings them. */
export const GUESTS = ['mother', 'father', 'guide', 'recruiter'] as const;

/** People with a place of their own in town who are not from the hostel. */
export const NEIGHBOURS = ['wadha', 'uncle'] as const;
export const NEIGHBOUR_TALK: Record<(typeof NEIGHBOURS)[number], readonly string[]> = {
  wadha: ['سيارتي؟ واقفة هناك. لا تلمسها، تعض.', 'سمعت الإيكو من آخر الشارع. السير يصيح يبغى تقاعد.', 'مازن طلب إعادة. قلت له السمبوسة خلصت.'],
  uncle: ['حيا الله ولدي. القهوة جاهزة من سنة ثمانين.', 'هذا البيت بناه جدي. والباب ركبه عمي، عشان كذا ما يتسكر.', 'أنت ولد من؟ لا تقول، خلني أحزر. ... ما عرفت.'],
};
