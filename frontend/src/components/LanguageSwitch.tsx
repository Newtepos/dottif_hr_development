import { Languages } from 'lucide-react';
import { useLang, useT, type Lang } from '@/i18n';
import { cn } from '@/lib/utils';

const OPTIONS: { value: Lang; label: string; title: string }[] = [
  { value: 'th', label: 'TH', title: 'ภาษาไทย' },
  { value: 'en', label: 'EN', title: 'English' },
];

/** TH | EN toggle. The choice is saved in this browser. */
const LanguageSwitch = ({ className }: { className?: string }) => {
  const { t, lang } = useT();
  const setLang = useLang((s) => s.setLang);
  return (
    <div
      role="group"
      aria-label={t('lang.label')}
      className={cn('inline-flex items-center gap-1 rounded-full border border-[#E5E0D6] bg-white p-0.5 text-xs', className)}
    >
      <Languages className="w-3.5 h-3.5 ml-1.5 text-[#919191]" aria-hidden />
      {OPTIONS.map((o) => (
        <button
          key={o.value}
          type="button"
          title={o.title}
          lang={o.value}
          aria-pressed={lang === o.value}
          onClick={() => setLang(o.value)}
          className={cn(
            'px-2 py-0.5 rounded-full font-medium cursor-pointer transition-colors',
            lang === o.value ? 'bg-[#174C3D] text-white' : 'text-[#59554D] hover:bg-[#F6F1E8]',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
};

export default LanguageSwitch;
