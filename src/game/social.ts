import type { GameState, Post } from './state';

export type Moment = 'drift' | 'escape' | 'busted' | 'fightWon' | 'fightLost' | 'borrowed' | 'crash' | 'mission' | 'photo' | 'jump' | 'outing' | 'radar';
interface Script { captions: readonly string[]; comments: readonly (readonly [who: string, text: string])[]; likes: readonly [number, number] }

/** What the town says about whatever Haidozo just did. */
const SCRIPTS: Record<Moment, Script> = {
  drift: { likes: [120, 900], captions: ['التاير الأخير قبل نهاية الشهر', 'الإيكو نست إنها سيارة عائلية', 'لفّة وحدة والبنزين خلص'], comments: [['طناح', 'الزاوية غلط بأربع درجات'], ['ابو فرح', 'شفته وأنا راقد. التواير غالية'], ['عريس الجنة', 'ربحت عشا. شكرًا. لا تقول إني قلت شكرًا'], ['الأسطى', 'أنتظرك بكرة الصبح']] },
  escape: { likes: [300, 1500], captions: ['الدورية تدوّر، وأنا أشرب كرك', 'اختفيت أسرع من راتب أول الشهر', 'قلت لهم بجيب الليسن من السيارة وما رجعت'], comments: [['عبود الدب', 'كنت وراك أركض عشان السندويش'], ['عريس الجنة', 'لوحتك مالت، عدلتها'], ['حساب مجهول', 'أنا الشرطي. شفت المقطع.']] },
  busted: { likes: [500, 2400], captions: ['دقيقة صمت على رصيدي', 'صورة تذكارية مع المخالفة', 'الشرطي سألني عن الاختبار بعد'], comments: [['ابو فرح', 'ما عندي سلف. قبل ما تسأل.'], ['طناح', 'كتبت لك خطة ترجع فيها المبلغ. ٤٧ يوم.'], ['الوالدة', 'اتصل علي حالًا']] },
  fightWon: { likes: [250, 1300], captions: ['نقاش ودّي حول موقف', 'هو اللي بدا، والكاميرا شاهدة', 'تمارين الصباح'], comments: [['عريس الجنة', 'يسارك طايحة. باقي زين.'], ['جدو', 'اسمه حوار الحضارات'], ['عبود الدب', 'بعد الهوشة تجوع صح؟']] },
  fightLost: { likes: [800, 3000], captions: ['انهزمت، بس المصور ممتاز', 'كنت أختبر الأرض', 'الجولة الثانية يوم أتعافى'], comments: [['طناح', 'تمرين الساعة ٥:٣٠. لا تتأخر.'], ['ابو فرح', 'اللصقات علي، بس ترجعها'], ['الدكتور صارم', 'وعندك طاقة تتهاوش؟ الكويز بكرة']] },
  borrowed: { likes: [90, 600], captions: ['استلفتها خمس دقايق بس', 'تجربة قيادة بدون موعد', 'المفتاح كان يناديني'], comments: [['راعي السيارة', 'رجعها يا ولد!'], ['عريس الجنة', 'رجعها وتانكيها فل. هذا الأصول'], ['الأسطى', 'هذي السيارة مالت خالي']] },
  crash: { likes: [200, 1100], captions: ['الجدار هو اللي دخل علي', 'صوت الشاحن الجديد', 'التأمين ما بيصدق'], comments: [['الأسطى', 'ثلاثة ريال، وحال غيرك خمسة'], ['عبود الدب', 'سمعتها من البيت'], ['جدو', 'الحمد لله على سلامة الجدار']] },
  mission: { likes: [150, 800], captions: ['يوم عادي في سكنات النازحون', 'خلّصناها، لا تسألوا كيف', 'الشباب بخير، والسيارة تقريبًا'], comments: [['عريس الجنة', 'امسح وجهي من الصورة'], ['ابو فرح', 'من دفع البترول؟'], ['طناح', 'تأخرنا ست دقايق عن الخطة']] },
  jump: { likes: [300, 1800], captions: ['تأكدت إن الإيكو ما تطير. تقريبًا.', 'شفت بيتنا من فوق', 'الهبوط كان فكرة السيارة'], comments: [['الأسطى', 'اسمع، المساعدين ما عليهم ضمان'], ['جدو', 'والله قلت طيارة رش'], ['طناح', 'أربع أمتار ونص. قست من الفيديو']] },
  radar: { likes: [200, 1400], captions: ['سيلفي بـ ٣ ريال، وبدون فلتر', 'الشرطة صارت مصورتي الخاصة', 'سألوني عن أحلى صورة لي، قلت عند الرادار'], comments: [['ابو فرح', 'بثلاثة ريال كنت صورتك أنا'], ['الوالدة', 'ليش كمتك مايلة يا ولدي؟'], ['جدو', 'يوم كنت أشتغل مصور جوازات ما طلع حد بهذا الوجه']] },
  outing: { likes: [200, 900], captions: ['يوم حلو في البلاد', 'سوالف وكرك', 'أول مرة أوصل في الوقت'], comments: [['عريس الجنة', 'لو زعّلتها بكلمك أنا'], ['طناح', 'وصلت قبلها بكم دقيقة؟'], ['الوالدة', 'من هذي؟ اتصل علي.'], ['جدو', 'اسأل مجرب. لا تسأل كيف انتهت']] },
  photo: { likes: [40, 500], captions: ['البلاد تفتح النفس', 'بدون فلتر، بس بغبار', 'صورة حال خلفية الشاشة'], comments: [['جدو', 'هذا المكان كنت أشتغل فيه. حارس. أو سباك'], ['عبود الدب', 'وين أقرب مطعم من هنا؟'], ['خالتي', 'ما شاء الله، متى بتتزوج؟']] },
};
export const POSTS_KEPT = 14;
const pick = <T>(list: readonly T[], random: () => number): T => list[Math.floor(random() * list.length)];

/** Films a moment: returns the save with a new post on top and the followers it brought. */
export function publish(s: GameState, moment: Moment, random: () => number = Math.random, caption?: string): GameState {
  const { captions, comments, likes } = SCRIPTS[moment], first = pick(comments, random), rest = comments.filter((c) => c !== first), last = s.posts[0]?.caption, fresh = captions.filter((c) => c !== last);
  const reach = 1 + s.followers / 800, post: Post = { id: (s.posts[0]?.id ?? 0) + 1, moment, day: s.day, hour: s.hour, caption: caption ?? pick(fresh, random), likes: Math.round((likes[0] + random() * (likes[1] - likes[0])) * reach), comments: [first, pick(rest, random)] };
  return { ...s, posts: [post, ...s.posts].slice(0, POSTS_KEPT), followers: s.followers + Math.max(1, Math.round(post.likes * 0.06)) };
}
