import axiosInstance from "@/utils/axios";
import { useInfiniteQuery } from "@tanstack/react-query";
import loginBackground from "@/assets/login-background.png";
import LeaveRequestCard from "@/components/LeaveRequestCard";
import { useState, useEffect, useCallback, useRef } from "react";

const getLeaveApproval = async ({ pageParam = 1 }) => {
    const response = await axiosInstance.get(`/leave-approval?page=${pageParam}`);
    return response.data;
};

const LeaveApproval = () => {
    const [activeRequest, setActiveRequest] = useState<any>(null);
    const scrollContainerRef = useRef<HTMLDivElement>(null);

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

    // Flatten all pages data into a single array
    const allLeaveRequests = data?.pages.flatMap(page => page.data) || [];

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
            
            <div className="request-form approve-table sticky top-0 bg-cover bg-center bg-no-repeat flex items-center justify-center w-[320px] h-[700px] px-6 py-4 rounded-[12px] shadow-md flex-col shrink-0">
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