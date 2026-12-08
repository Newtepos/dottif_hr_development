import { Link } from "react-router-dom";
import { useStore } from "@/store";
import { ROLE_LABELS } from "@/types/auth";

// Stage 6 replaces this with the employee dashboard (balances, credits, pending requests).
const Main = () => {
  const { user } = useStore();
  if (!user) return null;

  return (
    <div className="p-4 md:p-8 max-w-5xl w-full mx-auto">
      <h1 className="text-2xl md:text-3xl font-bold text-[#2F2F2F]">Hello, {user.firstName}</h1>
      <p className="text-[#59554D] mt-1">
        {ROLE_LABELS[user.role]}
        {user.position ? ` · ${user.position}` : ''}
        {user.supervisor ? ` · Supervisor: ${user.supervisor.firstName} ${user.supervisor.lastName}` : ''}
      </p>
      <div className="grid gap-4 sm:grid-cols-2 mt-8">
        <Link to="/leave-request" className="rounded-xl border border-[#E5E0D6] bg-white p-5 hover:shadow-md transition-shadow">
          <div className="font-semibold text-[#2F2F2F]">Request leave</div>
          <div className="text-sm text-[#59554D] mt-1">Annual, Business, Medical or Shift Change leave</div>
        </Link>
        <Link to="/my-requests" className="rounded-xl border border-[#E5E0D6] bg-white p-5 hover:shadow-md transition-shadow">
          <div className="font-semibold text-[#2F2F2F]">My requests</div>
          <div className="text-sm text-[#59554D] mt-1">Status, balances and cancelling pending requests</div>
        </Link>
        {(user.role === 'SUPERVISOR' || user.role === 'ADMIN') && (
          <Link to="/leave-approval" className="rounded-xl border border-[#E5E0D6] bg-white p-5 hover:shadow-md transition-shadow">
            <div className="font-semibold text-[#2F2F2F]">Approvals</div>
            <div className="text-sm text-[#59554D] mt-1">Review requests from your team</div>
          </Link>
        )}
        {user.role === 'ADMIN' && (
          <Link to="/admin/employees" className="rounded-xl border border-[#E5E0D6] bg-white p-5 hover:shadow-md transition-shadow">
            <div className="font-semibold text-[#2F2F2F]">Employees</div>
            <div className="text-sm text-[#59554D] mt-1">Create accounts, assign supervisors and roles</div>
          </Link>
        )}
      </div>
    </div>
  );
};

export default Main;
