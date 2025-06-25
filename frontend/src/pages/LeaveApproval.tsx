import  axiosInstance  from "@/utils/axios";
import { useQuery } from "@tanstack/react-query";
import loginBackground from "@/assets/login-background.png";
import LeaveRequestCard from "@/components/LeaveRequestCard";
import { useState } from "react";

const getLeaveApproval = async () => {
    const response = await axiosInstance.get("/leave-approval");
    return response.data;
};

const LeaveApproval = () => {

    const [activeRequest, setActiveRequest] = useState<any>(null);

    const { data, isPending, isSuccess, error } = useQuery({
        queryKey: ["leave-approval"],
        queryFn: getLeaveApproval,
    });
    
    return (
        <div className="login-container bg-cover bg-center bg-no-repeat h-full flex items-start justify-center px-[84px] py-[84px] overflow-y-auto gap-4" style={{ backgroundImage: `url(${loginBackground})` }}>
            <div className="flex flex-col gap-4  w-[430px] min-w-[300px]">
                {
                    isSuccess && data.map((item: any) => (
                        <LeaveRequestCard key={item.id} requestorName={item.requestorName} startDate={item.startDate} endDate={item.endDate} id={item.id} activeRequest={activeRequest} setActiveRequest={setActiveRequest} />
                    ))
                }
            </div>
            <div className="request-form approve-table sticky top-0  bg-cover bg-center bg-no-repeat flex items-center justify-center  w-[320px] h-[700px] px-6 py-4 rounded-[12px] shadow-md  flex-col shrink-0">
                <div className="approve-table-header">
                    <div className="approve-table-header-item">Requestor</div>
                    <div className="approve-table-header-item">Leave Date</div>
                    <div className="approve-table-header-item">Status</div>
                </div>
            </div>
        </div>
    );
};

export default LeaveApproval;