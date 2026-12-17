import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ChevronDown, LogOut, Menu, X } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useState } from 'react';
import { useStore } from '@/store';
import { logout } from '@/utils/auth';
import { roleLabel, type Role } from '@/types/auth';
import { useT, type TranslationKey } from '@/i18n';
import LanguageSwitch from '@/components/LanguageSwitch';
import { cn } from '@/lib/utils';
import logo from '../assets/logo.png';
import pageBackground from '../assets/login-background.png';

type NavItem = { to: string; label: TranslationKey; roles?: Role[] };

/** Menu items shown by role. Pages are also protected by route and by the API. */
const NAV_ITEMS: NavItem[] = [
  { to: '/main', label: 'nav.home' },
  { to: '/leave-request', label: 'nav.requestLeave' },
  { to: '/my-requests', label: 'nav.myRequests' },
  { to: '/leave-approval', label: 'nav.approvals', roles: ['SUPERVISOR', 'ADMIN'] },
  { to: '/admin/employees', label: 'nav.employees', roles: ['ADMIN'] },
  { to: '/admin/leave-balances', label: 'nav.leaveBalances', roles: ['ADMIN', 'CEO'] },
  { to: '/admin/shift-credits', label: 'nav.shiftCredits', roles: ['ADMIN'] },
  { to: '/admin/holidays', label: 'nav.holidays', roles: ['ADMIN'] },
  { to: '/admin/audit-log', label: 'nav.auditLog', roles: ['ADMIN'] },
];

const AppLayout = () => {
  const { user } = useStore();
  const { t } = useT();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const { pathname } = useLocation();

  if (!user) return null;
  const items = NAV_ITEMS.filter((item) => !item.roles || item.roles.includes(user.role));
  // Admin-only pages are grouped under one "Admin" menu on wide screens.
  const mainItems = items.filter((i) => !i.to.startsWith('/admin/'));
  const adminItems = items.filter((i) => i.to.startsWith('/admin/'));

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    cn(
      'px-3 py-2 rounded-md text-sm font-medium transition-colors',
      isActive ? 'bg-[#F6F1E8] text-[#3F3A31]' : 'text-[#59554D] hover:bg-[#F6F1E8]/60',
    );

  return (
    <div className="min-h-full flex flex-col">
      <header className="bg-white border-b border-[#E5E0D6] sticky top-0 z-20">
        <div className="flex items-center justify-between px-4 md:px-8 h-16">
          <div className="flex items-center gap-6">
            <div className="flex items-center">
              <img className="w-9 h-9 mr-[14px]" src={logo} alt="Dottif" />
              <span className="tracking-[4px] text-[#2F2F2F] font-medium hidden sm:inline">DOTTIF</span>
            </div>
            <nav className="hidden lg:flex items-center gap-1">
              {mainItems.map((item) => (
                <NavLink key={item.to} to={item.to} className={linkClass}>
                  {t(item.label)}
                </NavLink>
              ))}
              {adminItems.length > 0 && (
                <Popover open={adminOpen} onOpenChange={setAdminOpen}>
                  <PopoverTrigger asChild>
                    <button className={cn(linkClass({ isActive: pathname.startsWith('/admin/') }), 'flex items-center gap-1 cursor-pointer')}>
                      {t('nav.admin')} <ChevronDown className="w-4 h-4" />
                    </button>
                  </PopoverTrigger>
                  <PopoverContent align="start" className="w-52 p-1.5 flex flex-col">
                    {adminItems.map((item) => (
                      <NavLink key={item.to} to={item.to} className={linkClass} onClick={() => setAdminOpen(false)}>
                        {t(item.label)}
                      </NavLink>
                    ))}
                  </PopoverContent>
                </Popover>
              )}
            </nav>
          </div>
          <div className="hidden lg:flex items-center gap-4">
            <LanguageSwitch />
            <NavLink to="/account" className="text-right leading-tight hover:opacity-80" title={t('nav.myAccount')}>
              <div className="text-sm font-semibold text-[#2F2F2F]">
                {user.firstName} {user.lastName}
              </div>
              <div className="text-xs text-[#919191]">{roleLabel(user.role)}</div>
            </NavLink>
            <button
              onClick={handleLogout}
              className="flex items-center gap-1 text-sm text-[#59554D] hover:text-[#2F2F2F] cursor-pointer"
            >
              <LogOut className="w-4 h-4" /> {t('nav.logout')}
            </button>
          </div>
          <div className="lg:hidden flex items-center gap-2">
            <LanguageSwitch />
            <button className="p-2" onClick={() => setOpen(!open)} aria-label={t('nav.menu')}>
              {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
        {open && (
          <nav className="lg:hidden flex flex-col gap-1 px-4 pb-4 border-t border-[#E5E0D6] pt-3">
            {mainItems.map((item) => (
              <NavLink key={item.to} to={item.to} className={linkClass} onClick={() => setOpen(false)}>
                {t(item.label)}
              </NavLink>
            ))}
            {adminItems.length > 0 && <div className="px-3 pt-2 text-xs font-semibold text-[#919191] uppercase">{t('nav.admin')}</div>}
            {adminItems.map((item) => (
              <NavLink key={item.to} to={item.to} className={linkClass} onClick={() => setOpen(false)}>
                {t(item.label)}
              </NavLink>
            ))}
            <div className="flex items-center justify-between pt-3 mt-2 border-t border-[#E5E0D6]">
              <NavLink to="/account" className="text-sm" onClick={() => setOpen(false)}>
                <div className="font-semibold">
                  {user.firstName} {user.lastName}
                </div>
                <div className="text-xs text-[#919191]">{roleLabel(user.role)} · {t('nav.myAccount')}</div>
              </NavLink>
              <button onClick={handleLogout} className="flex items-center gap-1 text-sm cursor-pointer">
                <LogOut className="w-4 h-4" /> {t('nav.logout')}
              </button>
            </div>
          </nav>
        )}
      </header>
      {/* Same background on every page as the Login and Request Leave pages. */}
      <main
        className="flex-1 flex flex-col bg-cover bg-center bg-no-repeat bg-fixed"
        style={{ backgroundImage: `url(${pageBackground})` }}
      >
        <Outlet />
      </main>
    </div>
  );
};

export default AppLayout;
