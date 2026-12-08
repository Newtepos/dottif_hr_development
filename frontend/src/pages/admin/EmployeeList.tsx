import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Plus, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { usersApi, type UserFilters } from '@/api/users';
import { ROLE_LABELS, type Role } from '@/types/auth';
import { apiErrorMessage } from '@/utils/auth';
import { cn } from '@/lib/utils';

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

const EmployeeList = () => {
  const [search, setSearch] = useState('');
  const [role, setRole] = useState<Role | 'ALL'>('ALL');
  const [status, setStatus] = useState<NonNullable<UserFilters['status']>>('active');

  const filters: UserFilters = { search: search || undefined, role: role === 'ALL' ? undefined : role, status };
  const { data: users, isLoading, error } = useQuery({
    queryKey: ['users', filters],
    queryFn: () => usersApi.list(filters),
  });

  return (
    <div className="p-4 md:p-8 max-w-6xl w-full mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#2F2F2F]">Employees</h1>
          <p className="text-sm text-[#59554D]">Create accounts, assign supervisors and roles, deactivate leavers.</p>
        </div>
        <Button asChild className="bg-[#3F3A31] hover:bg-[#2F2F2F]">
          <Link to="/admin/employees/new">
            <Plus /> New employee
          </Link>
        </Button>
      </div>

      <div className="flex flex-wrap gap-3 mt-6">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#919191]" />
          <Input
            className="pl-9 bg-white"
            placeholder="Search name, email or position"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select value={role} onValueChange={(v) => setRole(v as Role | 'ALL')}>
          <SelectTrigger className="w-[170px] bg-white">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All roles</SelectItem>
            <SelectItem value="EMPLOYEE">Employee</SelectItem>
            <SelectItem value="SUPERVISOR">Supervisor</SelectItem>
            <SelectItem value="ADMIN">Administrator</SelectItem>
          </SelectContent>
        </Select>
        <Select value={status} onValueChange={(v) => setStatus(v as typeof status)}>
          <SelectTrigger className="w-[150px] bg-white">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="inactive">Inactive</SelectItem>
            <SelectItem value="all">All</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {error && <div className="mt-4 bg-red-100 border border-red-300 text-red-700 px-3 py-2 rounded">{apiErrorMessage(error)}</div>}

      <div className="mt-4 bg-white rounded-xl border border-[#E5E0D6] overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-[#F6F1E8] text-left text-[#3F3A31]">
            <tr>
              <th className="px-4 py-3 font-semibold">Name</th>
              <th className="px-4 py-3 font-semibold">Position</th>
              <th className="px-4 py-3 font-semibold">Role</th>
              <th className="px-4 py-3 font-semibold">Supervisor</th>
              <th className="px-4 py-3 font-semibold">Start date</th>
              <th className="px-4 py-3 font-semibold">Status</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-[#919191]">Loading...</td>
              </tr>
            )}
            {users?.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-[#919191]">No employees match these filters.</td>
              </tr>
            )}
            {users?.map((u) => (
              <tr key={u.id} className="border-t border-[#F0ECE4] hover:bg-[#FBF9F5]">
                <td className="px-4 py-3">
                  <Link to={`/admin/employees/${u.id}`} className="font-medium text-[#2F2F2F] hover:underline">
                    {u.firstName} {u.lastName}
                  </Link>
                  <div className="text-xs text-[#919191]">{u.email}</div>
                </td>
                <td className="px-4 py-3">{u.position ?? '-'}</td>
                <td className="px-4 py-3">{ROLE_LABELS[u.role]}</td>
                <td className="px-4 py-3">{u.supervisor ? `${u.supervisor.firstName} ${u.supervisor.lastName}` : '-'}</td>
                <td className="px-4 py-3 whitespace-nowrap">{formatDate(u.startDate)}</td>
                <td className="px-4 py-3">
                  <span
                    className={cn(
                      'inline-block px-2 py-0.5 rounded-full text-xs font-medium',
                      u.isActive ? 'bg-green-100 text-green-800' : 'bg-gray-200 text-gray-700',
                    )}
                  >
                    {u.isActive ? 'Active' : 'Inactive'}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default EmployeeList;
