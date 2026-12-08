import { useQuery } from '@tanstack/react-query';
import loginBackground from '../assets/login-background.png';
import RequestForm from '../components/RequestForm';
import BalanceSummary from '../components/BalanceSummary';
import { leaveApi } from '@/api/leave';

const RequestMangement = () => {
  const { data } = useQuery({ queryKey: ['my-balances'], queryFn: () => leaveApi.myBalances() });

  return (
    <div
      className="login-container bg-cover bg-center bg-no-repeat flex-1 flex flex-col items-center gap-6 px-4 py-8 md:px-[84px] md:py-[60px]"
      style={{ backgroundImage: `url(${loginBackground})` }}
    >
      {data && (
        <div className="w-full max-w-3xl">
          <BalanceSummary balances={data.balances} year={data.year} />
        </div>
      )}
      <RequestForm />
    </div>
  );
};

export default RequestMangement;
