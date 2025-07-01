import axiosInstance from "@/utils/axios";
import { useInfiniteQuery } from "@tanstack/react-query";
import loginBackground from "@/assets/login-background.png";
import LeaveRequestCard from "@/components/LeaveRequestCard";
import LeaveApprovalDetail from "@/components/LeaveApprovalDetail";
import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import type { LeaveApprovalResponse, RequestInfo } from "@/types/leaveApproval";
import type { LeaveType, LeaveTypeOptionResponse } from "@/types/form";

const getLeaveApproval = async ({ pageParam = 1 }) => {
    const response = await axiosInstance.get<LeaveApprovalResponse>(`/leave-approval?page=${pageParam}`);
    return response.data;
};



const LeaveApproval = () => {
    const [activeRequest, setActiveRequest] = useState<any>(null);
    const scrollContainerRef = useRef<HTMLDivElement>(null);
    const [leaveTypeList, setLeaveTypeList] = useState<LeaveType[]>([]);

    const getLeaveDetailFromActiveRequest = (request: RequestInfo) => {
        const leaveType = leaveTypeList.find((leaveType) => leaveType.id === request?.leaveTypeId);
        return {
            id: request.id,
            name: request.name,
            reason: request.reason,
            startDate: request.startDate,
            endDate: request.endDate,
            userId: request.userId,
            daysRequested: request.daysRequested,
            leaveType: `${leaveType?.name} Leave` || '',
            leaveTypeId: request.leaveTypeId,
            attachmentPath: request.attachmentPath,
            attachmentOriginalName: request.attachmentOriginalName,
        }
    }

    useEffect(() => {
        const fetchLeaveTypeList = async () => {
            const response: LeaveTypeOptionResponse = await axiosInstance.get("/leave/leave-type-option");
            const leaveTypeList = response.data.leaveTypeList.map((leaveType) => ({
                id: leaveType.id,
                name: leaveType.name
            }));
            setLeaveTypeList(leaveTypeList);
        }
        fetchLeaveTypeList();
    }, []);

    const {
        data,
        isPending,
        isSuccess,
        error,
        fetchNextPage,
        hasNextPage,
        isFetchingNextPage,
    } = useInfiniteQuery({
        queryKey: ["leave-approval"],
        queryFn: getLeaveApproval,
        initialPageParam: 1,
        getNextPageParam: (lastPage) => {
            const { pagination } = lastPage;
            if (pagination.currentPage < pagination.totalPages) {
                return pagination.currentPage + 1;
            }
            return undefined;
        },
    });

    const handleScroll = useCallback(() => {
        const container = scrollContainerRef.current;
        if (!container || !hasNextPage || isFetchingNextPage) return;

        const { scrollTop, scrollHeight, clientHeight } = container;
        
        // Load more when user scrolls to within 100px of the bottom
        if (scrollTop + clientHeight >= scrollHeight - 100) {
            fetchNextPage();
        }
    }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

    useEffect(() => {
        const container = scrollContainerRef.current;
        if (!container) return;

        container.addEventListener('scroll', handleScroll);
        return () => container.removeEventListener('scroll', handleScroll);
    }, [handleScroll]);

    const onActiveRequest = ({ action }: { action: 'approve' | 'reject' }) => {
        if (action === 'approve') {
            // move to next request
            const currectActiveRequestIndex = allLeaveRequests.findIndex((request) => request.id === activeRequest);
            const nextRequestIndex = currectActiveRequestIndex + 1;
            if (nextRequestIndex < allLeaveRequests.length) {
                setActiveRequest(allLeaveRequests[nextRequestIndex].id);
            } else {
                setActiveRequest(null);
            }
        } else {
            // move to next request
            setActiveRequest(null);
            console.log('reject');
        }
    }

    // Flatten all pages data into a single array
    const allLeaveRequests = data?.pages.flatMap(page => page.data) || [];

    // Find the specific request data
    const foundRequest: RequestInfo | undefined = allLeaveRequests.find((request) => request.id === activeRequest);
    
    // Memoize the request object to prevent unnecessary re-renders
    // Only recalculate when the actual request data or activeRequest changes
    const request = useMemo(() => {
        if (!activeRequest || !foundRequest) return null;
        return getLeaveDetailFromActiveRequest(foundRequest);
    }, [
        activeRequest, 
        foundRequest?.id,
        foundRequest?.name,
        foundRequest?.reason,
        foundRequest?.startDate,
        foundRequest?.endDate,
        foundRequest?.userId,
        foundRequest?.daysRequested,
        foundRequest?.leaveTypeId,
        foundRequest?.attachmentPath,
        foundRequest?.attachmentOriginalName,
        leaveTypeList
    ]);

    return (
        <div 
            ref={scrollContainerRef}
            className="login-container bg-cover bg-center bg-no-repeat h-full flex items-start justify-center px-[84px] py-[84px] overflow-y-auto gap-4" 
            style={{ backgroundImage: `url(${loginBackground})` }}
        >
            <div className="flex flex-col gap-4 w-[430px] min-w-[300px]">
                {isSuccess && allLeaveRequests.map((item: any) => (
                    <LeaveRequestCard 
                        key={item.id} 
                        requestorName={item.name} 
                        startDate={item.startDate} 
                        endDate={item.endDate} 
                        id={item.id} 
                        activeRequest={activeRequest} 
                        setActiveRequest={setActiveRequest} 
                    />
                ))}
                
                {/* Loading indicator for next page */}
                {isFetchingNextPage && (
                    <div className="flex justify-center py-4">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900"></div>
                    </div>
                )}
                
                {/* No more data indicator */}
                {isSuccess && !hasNextPage && allLeaveRequests.length > 0 && (
                    <div className="text-center py-4 text-gray-500">
                        No more leave requests to load
                    </div>
                )}

                {/* Initial loading state */}
                {isPending && (
                    <div className="flex justify-center py-8">
                        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gray-900"></div>
                    </div>
                )}

                {/* Error state */}
                {error && (
                    <div className="text-center py-4 text-red-500">
                        Error loading leave requests. Please try again.
                    </div>
                )}
            </div>
            <LeaveApprovalDetail request={request} onSubmit={onActiveRequest} />
        </div>
    );
};

export default LeaveApproval;