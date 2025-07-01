export type Pagination = {
    currentPage: number;
    totalPages: number;
    totalItems: number;
    itemsPerPage: number;
}

export type RequestInfo = {
    id: number;
    name: string;
    reason: string;
    startDate: string;
    endDate: string;
    userId: number;
    daysRequested: number;
    leaveType: string;
    leaveTypeId: number;
    attachmentPath: string;
    attachmentOriginalName: string;
}


export type LeaveApprovalResponse = {
    data: RequestInfo[];
    pagination: Pagination;
}
