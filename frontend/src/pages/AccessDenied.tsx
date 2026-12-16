import { Link } from 'react-router-dom';
import { ShieldX } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useT } from '@/i18n';

const AccessDenied = () => {
  const { t } = useT();
  return (
  <div className="flex-1 flex items-center justify-center p-8">
    <div className="text-center max-w-md">
      <ShieldX className="w-14 h-14 mx-auto text-[#B3261E]" />
      <h1 className="text-2xl font-bold text-[#2F2F2F] mt-4">{t('denied.title')}</h1>
      <p className="text-[#59554D] mt-2">
        {t('denied.body')}
      </p>
      <Button asChild className="mt-6 bg-[#F6F1E8] text-[#3F3A31] hover:bg-[#EDE5D6]">
        <Link to="/main">{t('denied.back')}</Link>
      </Button>
    </div>
  </div>
  );
};

export default AccessDenied;
