import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { LogOut, Menu, X } from 'lucide-react';
import { useState } from 'react';
import { useStore } from '@/store';
import { logout } from '@/utils/auth';
import { ROLE_LABELS, type Role } from '@/types/auth';
import { cn } from '@/lib/utils';
import logo from '../assets/logo.avif';

type NavItem = { to: string; label: string; roles?: Role[] };

/** Menu items shown by role. Pages are also protected by route and by the API. */
const NAV_ITEMS: NavItem[] = [
  { to: '/main', label: 'Home' },
  { to: '/leave-request', label: 'Request Leave' },
  { to: '/my-requests', label: 'My Requests' },
  { to: '/leave-approval', label: 'Approvals', roles: ['SUPERVISOR', 'ADMIN'] },
  { to: '/admin/employees', label: 'Employees', roles: ['ADMIN'] },
  { to: '/admin/leave-balances', label: 'Leave Balances', roles: ['ADMIN'] },
  { to: '/admin/shift-credits', label: 'Shift Credits', roles: ['ADMIN'] },
  { to: '/admin/holidays', label: 'Holidays', roles: ['ADMIN'] },
];

const AppLayout = () => {
  const { user } = useStore();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  if (!user) return null;
  const items = NAV_ITEMS.filter((item) => !item.roles || item.roles.includes(user.role));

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
            <div className="flex items-center gap-2">
              <img className="w-9 h-9" src={logo} alt="Dottif" />
              <span className="tracking-[4px] text-[#2F2F2F] font-medium hidden sm:inline">DOTTIF</span>
            </div>
            <nav className="hidden md:flex items-center gap-1">
              {items.map((item) => (
                <NavLink key={item.to} to={item.to} className={linkClass}>
                  {item.label}
                </NavLink>
              ))}
            </nav>
          </div>
          <div className="hidden md:flex items-center gap-4">
            <div className="text-right leading-tight">
              <div className="text-sm font-semibold text-[#2F2F2F]">
                {user.firstName} {user.lastName}
              </div>
              <div className="text-xs text-[#919191]">{ROLE_LABELS[user.role]}</div>
            </div>
            <button
              onClick={handleLogout}
              className="flex items-center gap-1 text-sm text-[#59554D] hover:text-[#2F2F2F] cursor-pointer"
            >
              <LogOut className="w-4 h-4" /> Logout
            </button>
          </div>
          <button className="md:hidden p-2" onClick={() => setOpen(!open)} aria-label="Menu">
            {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
        {open && (
          <nav className="md:hidden flex flex-col gap-1 px-4 pb-4 border-t border-[#E5E0D6] pt-3">
            {items.map((item) => (
              <NavLink key={item.to} to={item.to} className={linkClass} onClick={() => setOpen(false)}>
                {item.label}
              </NavLink>
            ))}
            <div className="flex items-center justify-between pt-3 mt-2 border-t border-[#E5E0D6]">
              <div className="text-sm">
                <div className="font-semibold">
                  {user.firstName} {user.lastName}
                </div>
                <div className="text-xs text-[#919191]">{ROLE_LABELS[user.role]}</div>
              </div>
              <button onClick={handleLogout} className="flex items-center gap-1 text-sm cursor-pointer">
                <LogOut className="w-4 h-4" /> Logout
              </button>
            </div>
          </nav>
        )}
      </header>
      <main className="flex-1 flex flex-col">
        <Outlet />
      </main>
    </div>
  );
};

export default AppLayout;
