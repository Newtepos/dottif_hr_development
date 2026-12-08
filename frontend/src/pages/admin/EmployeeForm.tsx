import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import ConfirmDialog from '@/components/ConfirmDialog';
import { usersApi, type UserInput } from '@/api/users';
import { ROLE_LABELS, type Role } from '@/types/auth';
import { apiErrorMessage } from '@/utils/auth';
import { useStore } from '@/store';

// Mirrors the API rules in backend/src/users/users.schemas.ts; the API stays the source of truth.
const schema = z.object({
  firstName: z.string().trim().min(1, 'Required'),
  lastName: z.string().trim().min(1, 'Required'),
  email: z.string().trim().email('Enter a valid email'),
  position: z.string().trim(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Required'),
  role: z.enum(['EMPLOYEE', 'SUPERVISOR', 'ADMIN']),
  supervisorId: z.string(),
  password: z.string(),
});
type FormValues = z.infer<typeof schema>;

const NO_SUPERVISOR = 'none';

const Field = ({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) => (
  <div className="flex flex-col gap-1.5">
    <Label className="text-xs font-bold text-[#2F2F2F]">{label}</Label>
    {children}
    {error && <span className="text-xs text-red-600">{error}</span>}
  </div>
);

const EmployeeForm = () => {
  const { id } = useParams();
  const isNew = !id;
  const userId = Number(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const currentUser = useStore((s) => s.user);
  const isSelf = currentUser?.id === userId;

  const [serverError, setServerError] = useState('');
  const [saved, setSaved] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const { data: user, isLoading } = useQuery({
    queryKey: ['user', userId],
    queryFn: () => usersApi.get(userId),
    enabled: !isNew,
  });
  const { data: supervisors = [] } = useQuery({
    queryKey: ['supervisor-options'],
    queryFn: usersApi.supervisorOptions,
  });

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      firstName: '', lastName: '', email: '', position: '', startDate: '',
      role: 'EMPLOYEE', supervisorId: NO_SUPERVISOR, password: '',
    },
  });
  const { register, handleSubmit, formState: { errors, isSubmitting }, setValue, watch, reset, setError } = form;

  useEffect(() => {
    if (user) {
      reset({
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        position: user.position ?? '',
        startDate: user.startDate.slice(0, 10),
        role: user.role,
        supervisorId: user.supervisorId ? String(user.supervisorId) : NO_SUPERVISOR,
        password: '',
      });
    }
  }, [user, reset]);

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['users'] });
    queryClient.invalidateQueries({ queryKey: ['user', userId] });
    queryClient.invalidateQueries({ queryKey: ['supervisor-options'] });
  };

  const onSubmit = async (values: FormValues) => {
    setServerError('');
    setSaved(false);
    if (isNew && values.password.length < 8) {
      setError('password', { message: 'Password must be at least 8 characters' });
      return;
    }
    if (!isNew && values.password && values.password.length < 8) {
      setError('password', { message: 'Password must be at least 8 characters' });
      return;
    }
    const input: UserInput = {
      firstName: values.firstName,
      lastName: values.lastName,
      email: values.email,
      position: values.position || null,
      startDate: values.startDate,
      role: values.role,
      supervisorId: values.supervisorId === NO_SUPERVISOR ? null : Number(values.supervisorId),
      ...(values.password && { password: values.password }),
    };
    try {
      if (isNew) {
        const created = await usersApi.create(input);
        refresh();
        navigate(`/admin/employees/${created.id}`, { replace: true });
      } else {
        if (isSelf) delete (input as Partial<UserInput>).role;
        await usersApi.update(userId, input);
        refresh();
        setValue('password', '');
        setSaved(true);
      }
    } catch (err) {
      setServerError(apiErrorMessage(err));
    }
  };

  const toggleActive = useMutation({
    mutationFn: () => usersApi.update(userId, { isActive: !user?.isActive }),
    onSuccess: () => {
      refresh();
      setConfirmOpen(false);
    },
    onError: (err) => {
      setServerError(apiErrorMessage(err));
      setConfirmOpen(false);
    },
  });

  if (!isNew && isLoading) return <div className="p-8 text-[#919191]">Loading...</div>;

  // An employee cannot report to themselves.
  const supervisorChoices = supervisors.filter((s) => s.id !== userId);

  return (
    <div className="p-4 md:p-8 max-w-3xl w-full mx-auto">
      <Link to="/admin/employees" className="inline-flex items-center gap-1 text-sm text-[#59554D] hover:underline">
        <ArrowLeft className="w-4 h-4" /> Employees
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-3 mt-3">
        <h1 className="text-2xl font-bold text-[#2F2F2F]">
          {isNew ? 'New employee' : `${user?.firstName} ${user?.lastName}`}
        </h1>
        {!isNew && user && (
          <span className={user.isActive ? 'text-green-700 text-sm font-medium' : 'text-gray-600 text-sm font-medium'}>
            {user.isActive ? 'Active' : 'Inactive'}
          </span>
        )}
      </div>

      {serverError && <div className="mt-4 bg-red-100 border border-red-300 text-red-700 px-3 py-2 rounded text-sm">{serverError}</div>}
      {saved && <div className="mt-4 bg-green-100 border border-green-300 text-green-800 px-3 py-2 rounded text-sm">Saved.</div>}

      <form onSubmit={handleSubmit(onSubmit)} className="mt-6 bg-white rounded-xl border border-[#E5E0D6] p-5 md:p-6 grid gap-5 sm:grid-cols-2">
        <Field label="First name" error={errors.firstName?.message}>
          <Input {...register('firstName')} />
        </Field>
        <Field label="Last name" error={errors.lastName?.message}>
          <Input {...register('lastName')} />
        </Field>
        <Field label="Email" error={errors.email?.message}>
          <Input type="email" autoComplete="off" {...register('email')} />
        </Field>
        <Field label="Job position" error={errors.position?.message}>
          <Input {...register('position')} />
        </Field>
        <Field label="Employment start date" error={errors.startDate?.message}>
          <Input type="date" {...register('startDate')} />
        </Field>
        <Field label="Role" error={errors.role?.message}>
          <Select value={watch('role')} onValueChange={(v) => setValue('role', v as Role)} disabled={isSelf}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(Object.keys(ROLE_LABELS) as Role[]).map((r) => (
                <SelectItem key={r} value={r}>{ROLE_LABELS[r]}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          {isSelf && <span className="text-xs text-[#919191]">You cannot change your own role.</span>}
        </Field>
        <Field label="Supervisor" error={errors.supervisorId?.message}>
          <Select value={watch('supervisorId')} onValueChange={(v) => setValue('supervisorId', v)}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NO_SUPERVISOR}>No supervisor</SelectItem>
              {supervisorChoices.map((s) => (
                <SelectItem key={s.id} value={String(s.id)}>
                  {s.firstName} {s.lastName} ({ROLE_LABELS[s.role]})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field label={isNew ? 'Initial password' : 'Reset password (leave blank to keep)'} error={errors.password?.message}>
          <Input type="password" autoComplete="new-password" placeholder="At least 8 characters" {...register('password')} />
        </Field>

        <div className="sm:col-span-2 flex flex-wrap justify-between gap-3 pt-2">
          {!isNew && user && !isSelf ? (
            <Button
              type="button"
              variant={user.isActive ? 'destructive' : 'outline'}
              onClick={() => setConfirmOpen(true)}
            >
              {user.isActive ? 'Deactivate account' : 'Reactivate account'}
            </Button>
          ) : (
            <span />
          )}
          <Button type="submit" disabled={isSubmitting} className="bg-[#3F3A31] hover:bg-[#2F2F2F]">
            {isSubmitting ? 'Saving...' : isNew ? 'Create employee' : 'Save changes'}
          </Button>
        </div>
      </form>

      <ConfirmDialog
        open={confirmOpen}
        title={user?.isActive ? 'Deactivate this account?' : 'Reactivate this account?'}
        message={
          user?.isActive
            ? `${user?.firstName} will be signed out and can no longer log in. Their leave history is kept.`
            : `${user?.firstName} will be able to log in again.`
        }
        confirmLabel={user?.isActive ? 'Deactivate' : 'Reactivate'}
        destructive={user?.isActive}
        busy={toggleActive.isPending}
        onConfirm={() => toggleActive.mutate()}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
};

export default EmployeeForm;
