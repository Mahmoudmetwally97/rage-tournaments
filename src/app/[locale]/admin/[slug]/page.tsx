import { redirect } from 'next/navigation';
import { isoToCairoLocal } from '@/lib/format';
import { label } from '@/lib/labels';
import { requireOrganizer, tr } from '@/lib/admin';
import { Btn, Card, Flash, Hidden, Pill, inputCls } from '@/components/admin/ui';
import { removeCover, saveCover, saveSettings, seedFirstStage, setTournamentStatus, setTournamentRole } from '../actions';

const local = isoToCairoLocal;

function Step({ n, title, desc, done, current, children }: { n: number; title: string; desc: string; done: boolean; current: boolean; children?: React.ReactNode }) {
  return (
    <li className={`flex gap-3 border p-3 ${done ? 'border-[#e5ed43]/40 bg-[#e5ed43]/5' : current ? 'border-[#e5ed43] bg-[#e5ed43]/10' : 'border-[#2b2d30] bg-[#0d0e10]'}`} data-testid={`step-${n}`}>
      <span className={`clip-chip flex h-7 w-7 shrink-0 items-center justify-center text-xs font-extrabold ${done ? 'bg-[#e5ed43] text-[#121408]' : 'border border-[#2b2d30] text-[#a4a6aa]'}`}>{done ? '✓' : n}</span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-extrabold text-[#f4f4ed]">{title}</p>
        <p className="mt-0.5 text-xs text-[#a4a6aa]">{desc}</p>
        {children && <div className="mt-2 flex flex-wrap items-center gap-2">{children}</div>}
      </div>
    </li>
  );
}

export default async function AdminOverview({
  params,
  searchParams
}: {
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<{ ok?: string; err?: string }>;
}) {
  const { locale: l, slug } = await params;
  const sp = await searchParams;
  const { locale, supabase, tournament: t, level, isSuper } = await requireOrganizer(l, slug);
  if (level === 'staff') redirect(`/${locale}/admin/${slug}/participants`);
  const tid = t!.id as string;
  const { data: team } = isSuper ? await supabase.rpc('admin_tournament_team', { p_tournament: tid }) : { data: [] as { user_id: string; username: string; level: string }[] };

  const [{ data: regs }, { data: pools }, { data: rule }, { data: matches }, { data: stages }] = await Promise.all([
    supabase.from('registrations').select('status').eq('tournament_id', tid),
    supabase.from('prize_pools').select('id').eq('tournament_id', tid),
    supabase.from('tournament_scoring_rules').select('placement_points,is_default').eq('tournament_id', tid).eq('is_active', true).maybeSingle(),
    supabase.from('matches').select('status,stage_id'),
    supabase.from('stages').select('id,stage_order').eq('tournament_id', tid)
  ]);
  const count = (st: string) => (regs ?? []).filter((r) => r.status === st).length;
  const stageIds = new Set((stages ?? []).map((s) => s.id));
  const ms = (matches ?? []).filter((m) => stageIds.has(m.stage_id));
  const doneMs = ms.filter((m) => m.status === 'completed').length;
  const isTeam = (t as { competition_type?: string }).competition_type === 'team';

  const checklist: [string, boolean][] = [
    [isTeam ? tr(locale, 'إعدادات البطولة (عدد الفرق)', 'Settings (team capacity)') : tr(locale, 'إعدادات البطولة (عدد اللاعبين، حجم المجموعة)', 'Settings (capacity, group size)'), (t!.max_participants ?? 0) > 0],
    [tr(locale, 'التاريخ محدد', 'Date set'), Boolean(t!.starts_at)],
    [isTeam ? tr(locale, 'نظام البراكت (BO1/BO3)', 'Bracket format (BO1/BO3)') : tr(locale, 'نقاط المركز والكيلز', 'Placement and kill points'), Boolean(rule?.placement_points) && Object.keys(rule?.placement_points ?? {}).length > 0 && !(rule as { is_default?: boolean } | null)?.is_default],
    [tr(locale, 'الجوائز', 'Prizes'), (pools ?? []).length > 0],
    [tr(locale, 'القواعد', 'Rules sections'), (t!.rules_sections ?? []).length > 0],
    [tr(locale, 'لاعبين مقبولين', 'Accepted players'), count('confirmed') + count('checked_in') > 0],
    [tr(locale, 'لاعبين عملوا تشيك إن', 'Players checked in'), count('checked_in') > 0],
    [tr(locale, 'الماتشات متولدة', 'Groups and matches seeded'), ms.length > 0],
    [tr(locale, 'كل النتائج مدخلة', 'All results entered'), ms.length > 0 && doneMs === ms.length]
  ];

  return (
    <div className="space-y-6">
      <Flash ok={sp.ok} err={sp.err} />
      {(() => {
        const st = String(t!.status);
        const checkedIn = count('checked_in');
        const accepted = count('confirmed') + checkedIn;
        const published = st !== 'draft';
        const finished = st === 'completed';
        const seeded = ms.length > 0;
        const allDone = seeded && doneMs === ms.length;
        const currentIdx = [published, accepted > 0, checkedIn > 0, seeded, finished].findIndex((d) => !d);
        const off = 'clip-btn cursor-not-allowed bg-[#1a1c1f] px-4 py-2 text-xs font-extrabold text-[#5b5e63]';
        return (
          <Card title={tr(locale, 'خطوات البطولة', 'Tournament progress')} right={<Pill on>{label(locale, t!.status)}</Pill>}>
            <ol className="space-y-2" data-testid="admin-stepper">
              <Step n={1} title={tr(locale, 'نشر البطولة', 'Publish the tournament')} desc={tr(locale, 'الصفحة تبقى ظاهرة للكل.', 'The page becomes visible to everyone.')} done={published} current={currentIdx === 0}>
                {published ? (
                  <form action={setTournamentStatus}>
                    <Hidden values={{ locale, slug, tid, status: 'draft' }} />
                    <Btn>{tr(locale, 'رجّع لمسودة', 'Back to draft')}</Btn>
                  </form>
                ) : (
                  <form action={setTournamentStatus}>
                    <Hidden values={{ locale, slug, tid, status: 'published' }} />
                    <Btn tone="primary">{tr(locale, 'انشر البطولة', 'Publish')}</Btn>
                  </form>
                )}
              </Step>

              <Step n={2} title={tr(locale, 'التسجيل', 'Registration')} desc={tr(locale, `افتح التسجيل واستقبل الطلبات. المقبولين: ${accepted}.`, `Open registration and take entries. Accepted: ${accepted}.`)} done={accepted > 0} current={currentIdx === 1}>
                <form action={setTournamentStatus}>
                  <Hidden values={{ locale, slug, tid, status: 'registration_open' }} />
                  <Btn tone={st === 'registration_open' ? 'primary' : 'default'}>{tr(locale, 'افتح التسجيل', 'Open registration')}</Btn>
                </form>
                <form action={setTournamentStatus}>
                  <Hidden values={{ locale, slug, tid, status: 'registration_closed' }} />
                  <Btn>{tr(locale, 'اقفل التسجيل', 'Close registration')}</Btn>
                </form>
              </Step>

              <Step n={3} title={tr(locale, 'التشيك إن', 'Check-in')} desc={tr(locale, `يفتح للمقبولين بس. عملوا تشيك إن: ${checkedIn}.`, `Opens to accepted players only. Checked in: ${checkedIn}.`)} done={checkedIn > 0} current={currentIdx === 2}>
                <form action={setTournamentStatus}>
                  <Hidden values={{ locale, slug, tid, status: 'check_in' }} />
                  <Btn tone={st === 'check_in' ? 'primary' : 'default'}>{tr(locale, 'افتح التشيك إن', 'Open check-in')}</Btn>
                </form>
                <form action={setTournamentStatus}>
                  <Hidden values={{ locale, slug, tid, status: 'registration_closed' }} />
                  <Btn>{tr(locale, 'اقفل التشيك إن', 'Close check-in')}</Btn>
                </form>
              </Step>

              <Step n={4} title={isTeam ? tr(locale, 'توليد البراكت', 'Generate the bracket') : tr(locale, 'توزيع المرحلة الأولى', 'Seed the first stage')} desc={isTeam ? tr(locale, 'ولّد البراكت من الفرق اللي عملت تشيك إن، من صفحة الماتشات.', 'Generate the bracket from checked-in teams on the Matches page.') : tr(locale, 'قسّم اللي عملوا تشيك إن على مجموعات وانشر البراكت.', 'Split checked-in players into groups and publish the bracket.')} done={seeded} current={currentIdx === 3}>
                {isTeam ? (
                  <a href={`/${locale}/admin/${slug}/matches?stage=1`} className="clip-btn bg-[#e5ed43] px-4 py-2 text-xs font-extrabold text-[#0b0c0d]">
                    {tr(locale, 'ولّد البراكت', 'Generate bracket')}
                  </a>
                ) : checkedIn > 0 ? (
                  <form action={seedFirstStage}>
                    <Hidden values={{ locale, slug, tid, publish: '1' }} />
                    <Btn tone="primary">{tr(locale, 'وزّع وانشر البراكت', 'Seed and publish bracket')}</Btn>
                  </form>
                ) : (
                  <span className={off}>{tr(locale, 'وزّع وانشر البراكت', 'Seed and publish bracket')}</span>
                )}
                {seeded && (
                  <a href={`/${locale}/admin/${slug}/matches?stage=1`} className="clip-btn border border-[#2b2d30] px-4 py-2 text-xs font-extrabold text-[#f4f4ed] hover:border-[#e5ed43]">
                    {tr(locale, 'ادخل النتايج', 'Enter scores')}
                  </a>
                )}
                {seeded && st !== 'live' && !finished && (
                  <form action={setTournamentStatus}>
                    <Hidden values={{ locale, slug, tid, status: 'live' }} />
                    <Btn>{tr(locale, 'ابدأ لايف', 'Go live')}</Btn>
                  </form>
                )}
              </Step>

              <Step n={5} title={tr(locale, 'إنهاء البطولة', 'Finish the tournament')} desc={allDone ? tr(locale, 'كل النتايج دخلت، تقدر تنهي.', 'Every result is in, you can finish.') : tr(locale, `لسه ${ms.length - doneMs} ماتش من غير نتايج.`, `${ms.length - doneMs} match(es) still need results.`)} done={finished} current={currentIdx === 4}>
                {finished ? (
                  <span className="text-xs font-bold text-[#e5ed43]">{tr(locale, 'خلصت', 'Finished')}</span>
                ) : allDone ? (
                  <form action={setTournamentStatus}>
                    <Hidden values={{ locale, slug, tid, status: 'completed' }} />
                    <Btn tone="primary">{tr(locale, 'إنهاء البطولة', 'Finish tournament')}</Btn>
                  </form>
                ) : (
                  <span className={off}>{tr(locale, 'إنهاء البطولة', 'Finish tournament')}</span>
                )}
              </Step>
            </ol>
          </Card>
        );
      })()}

      <Card title={tr(locale, 'قبل ما تنشر: جاهز؟', 'Before you publish: is it ready?')}>
        <ul className="grid gap-2 text-sm sm:grid-cols-2">
          {checklist.map(([label, ok]) => (
            <li key={label} className="flex items-center gap-2">
              <span className={ok ? 'text-[#e5ed43]' : 'text-[#6f7276]'}>{ok ? '✓' : '○'}</span>
              <span className={ok ? 'text-[#f4f4ed]' : 'text-[#a4a6aa]'}>{label}</span>
            </li>
          ))}
        </ul>
        <div className="mt-4 grid grid-cols-2 gap-2 text-xs text-[#a4a6aa] sm:grid-cols-4">
          <span>{tr(locale, 'معلق', 'Pending')}: {count('pending')}</span>
          <span>{tr(locale, 'مقبول', 'Accepted')}: {count('confirmed')}</span>
          <span>{tr(locale, 'تشيك إن', 'Checked in')}: {count('checked_in')}</span>
          <span>{tr(locale, 'ماتشات', 'Matches')}: {doneMs}/{ms.length}</span>
        </div>
      </Card>

      <Card title={tr(locale, 'صورة الغلاف', 'Cover image')}>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="relative h-36 overflow-hidden border border-[#2b2d30] bg-[#0d0e10]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={t!.cover_image_url || '/brand/rage-characters.png'} alt="" className={`absolute inset-0 h-full w-full object-cover ${t!.cover_image_url ? 'object-center opacity-80' : 'object-[62%_18%] opacity-70'}`} />
            <div className="absolute inset-0 ltr:bg-gradient-to-r rtl:bg-gradient-to-l from-[#0d0e10] via-[#0d0e10]/70 to-transparent" />
            <span className="absolute bottom-2 start-3 text-[10px] font-bold tracking-[0.16em] text-[#e5ed43]">
              {t!.cover_image_url ? tr(locale, 'صورة مخصصة', 'CUSTOM') : tr(locale, 'الصورة الافتراضية', 'DEFAULT ART')}
            </span>
          </div>
          <div className="space-y-3">
            <form action={saveCover} className="space-y-2">
              <Hidden values={{ locale, slug, tid }} />
              <input name="cover" type="file" required accept="image/jpeg,image/png,image/webp" className="block w-full text-xs text-[#a4a6aa] file:me-3 file:border-0 file:bg-[#23252a] file:px-3 file:py-2 file:text-xs file:font-bold file:text-[#f4f4ed]" />
              <Btn tone="primary">{tr(locale, 'رفع الصورة', 'Upload image')}</Btn>
            </form>
            {t!.cover_image_url && (
              <form action={removeCover}>
                <Hidden values={{ locale, slug, tid }} />
                <Btn tone="danger">{tr(locale, 'حذف والرجوع للافتراضي', 'Remove, use default art')}</Btn>
              </form>
            )}
            <p className="text-xs text-[#6f7276]">{tr(locale, 'JPG أو PNG أو WebP، حتى 3 ميجا. يفضل عريضة (مثلاً 1600×600). بيظهر في صفحة البطولة والكارت مع طبقة غامقة عشان الكلام يفضل مقروء.', 'JPG, PNG or WebP, up to 3 MB. Wide images work best (e.g. 1600x600). Shown on the tournament page and card under a dark overlay so text stays readable.')}</p>
          </div>
        </div>
      </Card>

      <Card title={tr(locale, 'الإعدادات', 'Settings')}>
        <form action={saveSettings} className="grid gap-3 sm:grid-cols-2">
          <Hidden values={{ locale, slug, tid }} />
          <label className="text-xs text-[#a4a6aa]">العنوان AR<input name="title_ar" defaultValue={t!.title_ar} className={inputCls} /></label>
          <label className="text-xs text-[#a4a6aa]">Title EN<input name="title_en" defaultValue={t!.title_en} className={inputCls} /></label>
          <label className="text-xs text-[#a4a6aa]">{isTeam ? tr(locale, 'أقصى عدد فرق (0 = مفتوح)', 'Max teams (0 = open)') : tr(locale, 'أقصى عدد لاعبين (0 = مفتوح)', 'Max players (0 = open)')}<input name="max_participants" type="number" min={0} defaultValue={t!.max_participants} className={inputCls} /></label>
          {!isTeam && <label className="text-xs text-[#a4a6aa]">{tr(locale, 'لاعبين في المجموعة', 'Players per group')}<input name="room_size" type="number" min={2} defaultValue={t!.room_size} className={inputCls} /></label>}
          <label className="text-xs text-[#a4a6aa]">{tr(locale, 'موعد البداية (توقيت القاهرة، فارغ = لم يحدد)', 'Start (Cairo time, empty = TBD)')}<input name="starts_at" type="datetime-local" lang="en-GB" dir="ltr" defaultValue={local(t!.starts_at)} className={inputCls} /></label>
          <label className="text-xs text-[#a4a6aa]">{tr(locale, 'فتح التشيك إن', 'Check-in opens')}<input name="checkin_opens_at" type="datetime-local" lang="en-GB" dir="ltr" defaultValue={local(t!.checkin_opens_at)} className={inputCls} /></label>
          <label className="text-xs text-[#a4a6aa]">{tr(locale, 'قفل التشيك إن', 'Check-in closes')}<input name="checkin_closes_at" type="datetime-local" lang="en-GB" dir="ltr" defaultValue={local(t!.checkin_closes_at)} className={inputCls} /></label>
          <label className="text-xs text-[#a4a6aa]">{tr(locale, 'رابط التواصل (ديسكورد)', 'Contact link (Discord)')}<input name="contact_url" defaultValue={t!.contact_url ?? ''} className={inputCls} /></label>
          <label className="text-xs text-[#a4a6aa]">{tr(locale, 'اسم زر التواصل', 'Contact label')}<input name="contact_label" defaultValue={t!.contact_label ?? ''} className={inputCls} /></label>
          <label className="flex items-center gap-2 text-sm text-[#f4f4ed]">
            <input name="requires_approval" type="checkbox" defaultChecked={t!.requires_approval} />
            {tr(locale, 'التسجيل بموافقة المنظم', 'Registration needs approval')}
          </label>
          <label className="flex items-center gap-2 text-sm text-[#f4f4ed]">
            <input name="is_test" type="checkbox" defaultChecked={Boolean((t as { is_test?: boolean }).is_test)} />
            {tr(locale, 'بطولة تجريبية (مخفية من القائمة العامة والرئيسية)', 'Test tournament (hidden from the public list and home)')}
          </label>
          <div className="sm:col-span-2"><Btn tone="primary">{tr(locale, 'حفظ', 'Save')}</Btn></div>
        </form>
      </Card>

      {isSuper && (
        <Card title={tr(locale, 'فريق البطولة', 'Tournament team')}>
          <p className="mb-3 text-xs text-[#a4a6aa]">
            {tr(locale, 'أدمن البطولة: تحكم كامل في البطولة دي بس. مشرف البطولة: يدخل النتائج ويعمل تشيك إن ويقبل أو يرفض اللاعبين. الاتنين مايشوفوش باقي البطولات أو إعدادات الموقع أو الصلاحيات.', 'Tournament admin: full control of this tournament only. Tournament moderator: enters results, checks players in, approves or rejects players. Neither can see other tournaments, site settings or roles.')}
          </p>
          <div className="space-y-2">
            {(team ?? []).map((m: { user_id: string; username: string; level: string }) => (
              <div key={m.user_id} className="flex flex-wrap items-center justify-between gap-2 border border-[#2b2d30] bg-[#0d0e10] px-3 py-2">
                <span className="text-sm text-[#f4f4ed] ltr-isolate">{m.username} <span className="ms-2 text-xs text-[#a4a6aa]">{m.level === 'admin' ? tr(locale, 'أدمن البطولة', 'Tournament admin') : tr(locale, 'مشرف البطولة', 'Tournament moderator')}</span></span>
                <form action={setTournamentRole}>
                  <Hidden values={{ locale, slug, tid, user: m.user_id, level: 'none' }} />
                  <Btn tone="danger">{tr(locale, 'شيل', 'Remove')}</Btn>
                </form>
              </div>
            ))}
            {(team ?? []).length === 0 && <p className="text-xs text-[#6f7276]">{tr(locale, 'مفيش حد لسه', 'Nobody yet')}</p>}
          </div>
          <form action={setTournamentRole} className="mt-4 flex flex-wrap items-end gap-2">
            <Hidden values={{ locale, slug, tid }} />
            <label className="text-xs text-[#a4a6aa]">{tr(locale, 'اسم المستخدم (لازم يكون مسجل)', 'Username (must have signed up)')}<input name="username" required className={inputCls} /></label>
            <label className="text-xs text-[#a4a6aa]">{tr(locale, 'الدور', 'Role')}
              <select name="level" className={inputCls}>
                <option value="moderator">{tr(locale, 'مشرف البطولة', 'Tournament moderator')}</option>
                <option value="admin">{tr(locale, 'أدمن البطولة', 'Tournament admin')}</option>
              </select>
            </label>
            <Btn tone="primary">{tr(locale, 'إضافة', 'Add')}</Btn>
          </form>
        </Card>
      )}
    </div>
  );
}
