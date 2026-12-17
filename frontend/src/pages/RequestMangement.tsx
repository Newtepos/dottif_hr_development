import { useQuery } from '@tanstack/react-query';
import RequestForm from '../components/RequestForm';
import BalanceSummary from '../components/BalanceSummary';
import { leaveApi } from '@/api/leave';
import { shiftApi } from '@/api/shift';

const RequestMangement = () => {
  const { data } = useQuery({ queryKey: ['my-balances'], queryFn: () => leaveApi.myBalances() });
  const { data: credits } = useQuery({ queryKey: ['my-credits'], queryFn: shiftApi.myCredits });

  return (
    <div className="login-container flex-1 flex flex-col items-center gap-6 px-4 py-8 md:px-8 lg:px-[84px] md:py-[60px]">
      {data && (
        <div className="w-full max-w-4xl">
          <BalanceSummary balances={data.balances} year={data.year} credits={credits} />
        </div>
      )}
      <RequestForm />
    </div>
  );
};

export default RequestMangement;
