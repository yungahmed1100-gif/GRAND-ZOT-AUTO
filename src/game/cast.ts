import type { Look } from '../entities/character';

export type HomieId = 'tannah' | 'abboud' | 'arees' | 'jaddo' | 'abufarah';
export type SpeakerId = HomieId | 'haidozo' | 'prof' | 'karak' | 'police' | 'mechanic' | 'racer' | 'layan' | 'wadha' | 'uncle';
export const NAMES: Record<SpeakerId, string> = { haidozo: 'حيدوزو', tannah: 'طناح', abboud: 'عبود الدب', arees: 'عريس الجنة', jaddo: 'جدو', abufarah: 'ابو فرح', prof: 'الدكتور صارم', karak: 'راعي الكرك', police: 'شرطي المرور', mechanic: 'الأسطى', racer: 'مازن تيربو', layan: 'ليان', wadha: 'وضحى', uncle: 'العم سالم' };
export const LOOKS: Record<Exclude<SpeakerId, 'haidozo' | 'police' | 'layan'>, Look> = {
  tannah: { face: 'slim', headgear: 'kumma', robe: '#cfd9e2', accent: '#1f5f8b', skin: '#a9714f', width: 0.85, height: 1.05, beard: 'none' },
  abboud: { face: 'stern', headgear: 'kumma', robe: '#f2eee4', accent: '#3a7d44', skin: '#b98260', width: 1.65, height: 1.02, beard: 'full' },
  arees: { face: 'young', headgear: 'massar', robe: '#fbfaf6', accent: '#6a2c91', skin: '#c08c68', width: 0.98, height: 1.02, beard: 'short' },
  jaddo: { face: 'old', headgear: 'massar', robe: '#e2d3b5', accent: '#a5552a', skin: '#9c6847', width: 0.95, height: 0.95, beard: 'grey' },
  abufarah: { face: 'calm', headgear: 'kumma', robe: '#d6cbb8', accent: '#d08a1e', skin: '#b27a57', width: 1.15, height: 0.99, beard: 'full', glasses: true },
  prof: { face: 'stern', headgear: 'massar', robe: '#ffffff', accent: '#23395b', skin: '#a9714f', width: 1.05, height: 1.04, beard: 'grey', glasses: true },
  karak: { face: 'haidozo', outfit: 'kurta', headgear: 'cap', robe: '#7c8f63', accent: '#c8451b', skin: '#8a5a3c', width: 1.1, height: 0.97, beard: 'short' },
  racer: { face: 'young', outfit: 'kurta', headgear: 'cap', robe: '#e2a615', accent: '#1b1c1f', skin: '#a9714f', width: 0.9, height: 1.03, beard: 'short' },
  /** Race mechanic and rally driver, 29. */
  wadha: { face: 'layla', outfit: 'site', headgear: 'hijab', robe: '#3a3f47', accent: '#8c1c2f', skin: '#b98260', width: 0.9, height: 0.99 },
  uncle: { face: 'uncle', headgear: 'massar', robe: '#f4f0e6', accent: '#5a3d7a', skin: '#a9714f', width: 1.1, beard: 'grey' },
  mechanic: { face: 'calm', outfit: 'kurta', headgear: 'cap', robe: '#33506b', accent: '#1d2b38', skin: '#936141', width: 1.1, beard: 'full' },
};
export const HOMIES: HomieId[] = ['tannah', 'abboud', 'arees', 'jaddo', 'abufarah'];
export const CHATTER: Record<HomieId, string[]> = {
  tannah: ['حيدوزو! عندك سلف ريال؟ أردّه لك يوم التخرج إن شاء الله.', 'أنا ما كسلان، أنا بس أوفّر طاقتي حال الفاينل.', 'سمعت الدكتور صارم يحضّر كويز فجأة. أنا مريض من اليوم.'],
  abboud: ['شي أكل؟ أنا تغديت مرتين بس ما أحس بشي.', 'الكنبة هذي حالي أنا. جرّب تجلس وبتشوف.', 'الرجيم يبدا يوم الأحد. ما هذا الأحد، الأحد الثاني.'],
  arees: ['شوف المصر كيف مرتب! هذي كشخة ما تتكرر.', 'اليوم حاسس إني بخطب. من؟ ما أعرف بعد.', 'العطر هذا يوصل قبلي بخمس دقايق.'],
  jaddo: ['على أيامنا كنا نمشي الجامعة حفاي... الجامعة فتحت قبل عشرين سنة؟ اسكت.', 'اشرب ماي الفلج يا ولدي، أحسن عن الطاقة مالكم.', 'أنا في السنة السابعة، والعلم ما له عمر.'],
  abufarah: ['موه أخبارك يا حيدوزو؟ والكهرباء من بيدفعها؟', 'أنا ما بخيل، أنا مدير مالية السكن.', 'حسبتها: لو ما نشرب كرك شهر، نشتري كرك شهرين.'],
};

/** People with a place of their own in town who are not from the hostel. */
export const NEIGHBOURS = ['wadha', 'uncle'] as const;
export const NEIGHBOUR_TALK: Record<(typeof NEIGHBOURS)[number], readonly string[]> = {
  wadha: ['سيارتي؟ واقفة هناك. لا تلمسها، تعض.', 'سمعت الإيكو من آخر الشارع. السير يصيح يبغى تقاعد.', 'مازن طلب إعادة. قلت له السمبوسة خلصت.'],
  uncle: ['حيا الله ولدي. القهوة جاهزة من سنة ثمانين.', 'هذا البيت بناه جدي. والباب ركبه عمي، عشان كذا ما يتسكر.', 'أنت ولد من؟ لا تقول، خلني أحزر. ... ما عرفت.'],
};
