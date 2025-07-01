import type { RequestInfo } from "@/types/leaveApproval";
import { useState, useEffect } from "react";

const seperator = () => {
    return (
        <div className="seperator w-full h-[1px] bg-[#174C3D] my-3"></div>
    );
}

const requestItem = (item: string, value: string) => {
    return (
        <div className="request-item w-full">
            <div className="request-item-header">
                <div className="request-item-header-item text-[#2F2F2F] text-[14px] font-bold">{item}</div>
                <div className="request-item-header-item text-[#2F2F2F] text-[12px] font-regular break-words whitespace-normal">{value || '-'}</div>
            </div>
        </div>
    );
}

const leaveDetail = (request: RequestInfo, onSubmit: ({ action }: { action: 'approve' | 'reject' }) => void) => {
    const getDatePeriod = (startDate: string, endDate: string) => {
        const isSameDate = startDate === endDate;
        const startDateTime = new Date(startDate);
        const startDateString = startDateTime.toLocaleDateString('en-GB', { 
            day: '2-digit', 
            month: 'short', 
            year: 'numeric' 
        });
        if (isSameDate) {
            return startDateString;
        }
        const endDateTime = new Date(endDate);
        const endDateString = endDateTime.toLocaleDateString('en-GB', { 
            day: '2-digit', 
            month: 'short', 
            year: 'numeric' 
        });
        return `${startDateString} - ${endDateString}`;
    }

    const leaveType = request.leaveType;
    const dateType = getDatePeriod(request.startDate, request.endDate);
    const remarks = request.reason;
    const leaveAmount = request.daysRequested;
    const attachment = request.attachmentOriginalName;

    return (
    <div className="w-full h-full flex flex-col justify-between">
        <div className="approve-table-header w-full">
            <div className="request-detail-header text-[#174C3D] text-[18px] font-bold">Request Detail</div>
            <div className="request-item-container my-3">{requestItem("Requestor", "John Doe")}</div>
            {seperator()}           
            <div className="request-body-container">
                <div className="request-item-container my-3">{requestItem("Leave Type", leaveType)}</div>
                <div className="request-item-container my-3">{requestItem("Leave Date", dateType)}</div>
                <div className="request-item-container my-3">{requestItem("Remarks", remarks)}</div>
                <div className="request-item-container my-3">{requestItem("Attachment", attachment)}</div>
            </div>
        </div>
        <div className="approve-table-footer w-full">
            {seperator()}           
            <div className="leave-total-container">
                <div className="leave-total-item flex gap-2 justify-end text-[#174C3D] text-[14px] font-bold">
                    <div className="leave-total-item-text">Leave amount</div>
                    <div>:</div>
                    <div className="leave-total-item-text"> {leaveAmount} {leaveAmount > 1 ? 'days' : 'day'}</div>
                </div>
                <div className="action-container flex gap-2 justify-between mt-5">
                    <div className="action-item text-[#363636] w-1/2 bg-[#CCCCCC] text-[14px] text-center py-3 rounded-[12px] cursor-pointer" onClick={() => onSubmit({ action: 'reject' })}>Reject</div>
                    <div className="action-item text-white w-1/2 bg-[#174C3D] text-[14px] text-center py-3 rounded-[12px] cursor-pointer" onClick={() => onSubmit({ action: 'approve' })}>Approve</div>
                </div>
            </div>
        </div>
    </div>
    );
}

const LeaveApprovalDetail = ({ request, onSubmit }: { request: RequestInfo | null, onSubmit: ({ action }: { action: 'approve' | 'reject' }) => void }) => {
    const [isVisible, setIsVisible] = useState(false);
    const [currentRequest, setCurrentRequest] = useState<RequestInfo | null>(request);

    useEffect(() => {
        const timer = setTimeout(() => {
            setIsVisible(true);
            setCurrentRequest(request);
        }, 50); 

        return () => clearTimeout(timer);
    }, []);

    useEffect(() => {
        if (currentRequest !== request) {
            setIsVisible(false);
            const timer = setTimeout(() => {
                setCurrentRequest(request);
                setTimeout(() => {
                    setIsVisible(true);
                }, 50);
            }, 400);
            return () => clearTimeout(timer);
        }
    }, [request, currentRequest]);

    return (
        <div className={`request-form approve-table sticky top-0 bg-cover bg-center bg-no-repeat flex items-start justify-between w-[320px] h-[700px] px-8 py-8 rounded-[12px] shadow-md flex-col shrink-0 transition-all duration-500 ease-in-out ${
            isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
        }`}>
            {currentRequest && leaveDetail(currentRequest, onSubmit)}
            {(!currentRequest) && (
                <div className="w-full h-full flex items-center justify-center">
                    <div className="text-[#174C3D] text-[18px] font-bold">No request found</div>
                </div>
            )}
        </div>
    );
};

export default LeaveApprovalDetail;