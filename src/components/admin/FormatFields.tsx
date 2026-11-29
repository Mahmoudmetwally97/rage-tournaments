'use client';
import { useState } from 'react';

const cls = 'w-full border border-[#2b2d30] bg-[#0d0e10] px-3 py-2 text-sm text-[#f4f4ed] placeholder:text-[#6f7276] focus:border-[#e5ed43] focus:outline-none';

/** Format picker plus the size fields. Team formats count teams (no players per group); only FFA needs a room size. */
export default function FormatFields({ ar }: { ar: boolean }) {
  const [fmt, setFmt] = useState('ffa');
  const team = fmt.startsWith('sd_');
  const ffa = fmt === 'ffa';
  const t = (a: string, e: string) => (ar ? a : e);
  return (
    <>
      <label className="text-xs text-[#a4a6aa]">{t('النظام', 'Format')}
        <select name="format" className={cls} value={fmt} onChange={(e) => setFmt(e.target.value)}>
          <option value="ffa">{t('FFA فردي بالغرف (نقاط المركز + الكيلز)', 'Solo FFA in rooms (placement + kills)')}</option>
          <option value="sd_single">{t('تيمات SD: خروج مباشر (5 أساسي + 2 بدلاء)', 'Teams SD: single elimination (5 players + 2 subs)')}</option>
          <option value="sd_double">{t('تيمات SD: خروج مزدوج (فرصة تانية)', 'Teams SD: double elimination (second chance)')}</option>
          <option value="duel_single">{t('1v1: خروج مباشر (لاعب ضد لاعب)', '1v1: single elimination (player vs player)')}</option>
          <option value="duel_double">{t('1v1: خروج مزدوج (فرصة تانية)', '1v1: double elimination (second chance)')}</option>
          <option value="sniper_single">{t('Sniper 1v1: خروج مباشر', 'Sniper 1v1: single elimination')}</option>
          <option value="sniper_double">{t('Sniper 1v1: خروج مزدوج', 'Sniper 1v1: double elimination')}</option>
        </select>
      </label>
      <label className="text-xs text-[#a4a6aa]">
        {team ? t('أقصى عدد تيمات (0 = مفتوح)', 'Max teams (0 = open)') : t('أقصى عدد لاعبين (0 = مفتوح)', 'Capacity (0 = open)')}
        <input key={team ? 'team' : 'solo'} name="max_participants" type="number" min={0} defaultValue={team ? 0 : 64} className={cls} dir="ltr" />
      </label>
      {ffa && (
        <label className="text-xs text-[#a4a6aa]">{t('لاعبين في المجموعة', 'Players per group')}
          <input name="room_size" type="number" min={2} defaultValue={25} className={cls} dir="ltr" />
        </label>
      )}
    </>
  );
}
