import type { GameState, Post } from './state';

export type Moment = 'drift' | 'escape' | 'busted' | 'fightWon' | 'fightLost' | 'borrowed' | 'crash' | 'mission' | 'photo' | 'jump' | 'outing' | 'radar';
interface Script { captions: readonly string[]; comments: readonly (readonly [who: string, text: string])[]; likes: readonly [number, number] }

/** What the town says about whatever Haidozo just did. */
const SCRIPTS: Record<Moment, Script> = {
  drift: { likes: [120, 900], captions: ['التاير الأخير قبل نهاية الشهر', 'الإيكو نست إنها سيارة عائلية', 'لفّة وحدة والبنزين خلص'], comments: [['طناح', 'أنا اللي علمته'], ['ابو فرح', 'التواير بكم؟ اسأل بس'], ['جدو', 'على أيامنا كنا نفحط بالحمار'], ['الأسطى', 'أنتظرك بكرة الصبح']] },
  escape: { likes: [300, 1500], captions: ['الدورية تدوّر، وأنا أشرب كرك', 'اختفيت أسرع من راتب أول الشهر', 'قلت لهم بجيب الليسن من السيارة وما رجعت'], comments: [['عبود الدب', 'كنت وراك أركض عشان السندويش'], ['عريس الجنة', 'طلعت حلو في الكاميرا'], ['حساب مجهول', 'أنا الشرطي. شفت المقطع.']] },
  busted: { likes: [500, 2400], captions: ['دقيقة صمت على رصيدي', 'صورة تذكارية مع المخالفة', 'الشرطي سألني عن الاختبار بعد'], comments: [['ابو فرح', 'ما عندي سلف. قبل ما تسأل.'], ['طناح', 'حذفت رقمك مؤقتًا'], ['الوالدة', 'اتصل علي حالًا']] },
  fightWon: { likes: [250, 1300], captions: ['نقاش ودّي حول موقف', 'هو اللي بدا، والكاميرا شاهدة', 'تمارين الصباح'], comments: [['عريس الجنة', 'الدشداشة ما انكسرت! احترام'], ['جدو', 'اسمه حوار الحضارات'], ['عبود الدب', 'بعد الهوشة تجوع صح؟']] },
  fightLost: { likes: [800, 3000], captions: ['انهزمت، بس المصور ممتاز', 'كنت أختبر الأرض', 'الجولة الثانية يوم أتعافى'], comments: [['طناح', 'شفتها سبع مرات'], ['ابو فرح', 'اللصقات علي، بس ترجعها'], ['الدكتور صارم', 'وعندك طاقة تتهاوش؟ الكويز بكرة']] },
  borrowed: { likes: [90, 600], captions: ['استلفتها خمس دقايق بس', 'تجربة قيادة بدون موعد', 'المفتاح كان يناديني'], comments: [['راعي السيارة', 'رجعها يا ولد!'], ['طناح', 'فيها مكيف؟'], ['الأسطى', 'هذي السيارة مالت خالي']] },
  crash: { likes: [200, 1100], captions: ['الجدار هو اللي دخل علي', 'صوت الشاحن الجديد', 'التأمين ما بيصدق'], comments: [['الأسطى', 'ثلاثة ريال، وحال غيرك خمسة'], ['عبود الدب', 'سمعتها من البيت'], ['جدو', 'الحمد لله على سلامة الجدار']] },
  mission: { likes: [150, 800], captions: ['يوم عادي في سكنات النازحون', 'خلّصناها، لا تسألوا كيف', 'الشباب بخير، والسيارة تقريبًا'], comments: [['عريس الجنة', 'ليش ما صورتوني؟'], ['ابو فرح', 'من دفع البترول؟'], ['طناح', 'الفكرة فكرتي']] },
  jump: { likes: [300, 1800], captions: ['تأكدت إن الإيكو ما تطير. تقريبًا.', 'شفت بيتنا من فوق', 'الهبوط كان فكرة السيارة'], comments: [['الأسطى', 'اسمع، المساعدين ما عليهم ضمان'], ['جدو', 'والله قلت طيارة رش'], ['طناح', 'كنت بحزام؟ أنا أسأل عن السيارة']] },
  radar: { likes: [200, 1400], captions: ['سيلفي بـ ٣ ريال، وبدون فلتر', 'الشرطة صارت مصورتي الخاصة', 'سألوني عن أحلى صورة لي، قلت عند الرادار'], comments: [['ابو فرح', 'بثلاثة ريال كنت صورتك أنا'], ['عريس الجنة', 'الكمة مايلة، خسارة'], ['جدو', 'ليش مستعجل؟ محد ينتظرك']] },
  outing: { likes: [200, 900], captions: ['يوم حلو في البلاد', 'سوالف وكرك', 'أول مرة أوصل في الوقت'], comments: [['عريس الجنة', 'ليش ما استشرتني في اللبس؟'], ['طناح', 'ومن دفع؟'], ['الوالدة', 'من هذي؟ اتصل علي.'], ['جدو', 'على أيامنا كنا نرسل حمام']] },
  photo: { likes: [40, 500], captions: ['البلاد تفتح النفس', 'بدون فلتر، بس بغبار', 'صورة حال خلفية الشاشة'], comments: [['جدو', 'هذا المكان كنت ألعب فيه'], ['عبود الدب', 'وين أقرب مطعم من هنا؟'], ['خالتي', 'ما شاء الله، متى بتتزوج؟']] },
};
export const POSTS_KEPT = 14;
const pick = <T>(list: readonly T[], random: () => number): T => list[Math.floor(random() * list.length)];

/** Films a moment: returns the save with a new post on top and the followers it brought. */
export function publish(s: GameState, moment: Moment, random: () => number = Math.random, caption?: string): GameState {
  const { captions, comments, likes } = SCRIPTS[moment], first = pick(comments, random), rest = comments.filter((c) => c !== first), last = s.posts[0]?.caption, fresh = captions.filter((c) => c !== last);
  const reach = 1 + s.followers / 800, post: Post = { id: (s.posts[0]?.id ?? 0) + 1, moment, day: s.day, hour: s.hour, caption: caption ?? pick(fresh, random), likes: Math.round((likes[0] + random() * (likes[1] - likes[0])) * reach), comments: [first, pick(rest, random)] };
  return { ...s, posts: [post, ...s.posts].slice(0, POSTS_KEPT), followers: s.followers + Math.max(1, Math.round(post.likes * 0.06)) };
}
