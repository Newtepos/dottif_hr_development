import { Umbrella } from 'lucide-react';
import { useState, useEffect } from 'react';

interface LeaveRequestCardProps {
  requestorName: string;
  startDate: string;
  endDate: string;
  id: string;
  setActiveRequest: (request: any) => void;
  activeRequest: any;
}

const LeaveRequestCard = ({ requestorName = '-', startDate, endDate, id, setActiveRequest, activeRequest }: LeaveRequestCardProps) => {
    const [isVisible, setIsVisible] = useState(false);

    useEffect(() => {
        const timer = setTimeout(() => {
            setIsVisible(true);
        }, 50); 

        return () => clearTimeout(timer);
    }, []);

    const formatDate = (date: string) => {
        return new Date(date).toLocaleDateString('en-GB', { 
            day: '2-digit', 
            month: 'short', 
            year: 'numeric' 
        });
    }

    const handleLeaveRequest = (id: string) => {
        setActiveRequest(id);
    }

      const isActive = activeRequest === id;

    return (
    <div className={`group rounded-xl shadow-sm border border-gray-100 p-6 max-w-md flex justify-start items-center cursor-pointer px-6 py-3 gap-6 transition-all duration-500 ease-in-out ${
        isActive ? 'bg-[#174C3D]' : 'bg-white hover:bg-[#174C3D]'
    } ${
        isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
    }`} onClick={() => handleLeaveRequest(id)}>
        <div className={`leave-type-image-wrapper w-[42px] h-[42px] rounded-full shadow-md transition-colors duration-300 flex items-center justify-center ${
            isActive ? 'bg-white' : 'bg-[#174C3D] group-hover:bg-white'
        }`}>
            <Umbrella className={`w-5 h-5 transition-colors duration-300 ${
                isActive ? 'text-[#174C3D]' : 'text-white group-hover:text-[#174C3D]'
            }`} />
        </div>
        <div className="leave-request-info-wrapper">
            <div className={`leave-request-header font-bold text-[16px] transition-colors duration-300 ${
                isActive ? 'text-white' : 'text-[#174C3D] group-hover:text-white'
            }`}>Leave Request</div>
            <div className="leave-request-info-wrapper flex flex-col gap-2">
                <div className='leave-info-item'>
                    <div className={`leave-info-item-label text-[12px] font-bold transition-colors duration-300 ${
                        isActive ? 'text-white' : 'text-[#141414] group-hover:text-white'
                    }`}>Requestor</div>
                    <div className={`leave-info-item-value text-[12px] font-medium transition-colors duration-300 ${
                        isActive ? 'text-white' : 'text-[#141414] group-hover:text-white'
                    }`}>{requestorName}</div>
                </div>
                <div className='leave-info-item'>
                    <div className={`leave-info-item-label text-[12px] font-bold transition-colors duration-300 ${
                        isActive ? 'text-white' : 'text-[#141414] group-hover:text-white'
                    }`}>Leave Date</div>
                    <div className={`leave-info-item-value text-[12px] font-medium transition-colors duration-300 ${
                        isActive ? 'text-white' : 'text-[#141414] group-hover:text-white'
                    }`}>{formatDate(startDate)} - {formatDate(endDate)}</div>
                </div>
            </div>
        </div>
    </div>
  );
};

export default LeaveRequestCard;
