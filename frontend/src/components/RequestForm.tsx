import { useState, useEffect } from 'react';
import TabSelector from './TabSelector';
import ShiftChangeForm from './ShiftChangeForm';
import { z } from 'zod';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useStore } from '@/store';
import type { formItem, LeaveType } from '@/types/form';
import axiosInstance from "@/utils/axios";

type LeaveRemainingDaysResponse = {
    data: {
        leaveBalance: LeaveRemainingDays[]
    }
}

type LeaveRemainingDays = {
    leaveTypeId: number;
    totalDays: number;
    usedDays: number;
    remainingDays: number;
}


type form = formItem[];
type tabMenuType = 'Leave' | 'Shift Change';
type LeaveTypeOptionResponse = {
    data: {
        message: string;
        leaveTypeList: LeaveType[];
    }
}

const RequestForm = () => {
    const [leaveTypeList, setLeaveTypeList] = useState<LeaveType[]>([]);
    const dateTypeOption = [{ id: 1, name: 'Day' }, { id: 2, name: 'Half Day' }];
    const leaveSessionOption = [{ id: 1, name: 'First Half' }, { id: 2, name: 'Second Half' }, { id: 3, name: 'Full Day' }];
    const [leaveRemainingDays, setLeaveRemainingDays] = useState<LeaveRemainingDays[]>([]);
    const [activeLeaveRemainingDays, setActiveLeaveRemainingDays] = useState<LeaveRemainingDays | null>(null);
    const [useLeaveDays, setUseLeaveDays] = useState<number>(0);
    const tabMenu : tabMenuType[] = ['Leave', 'Shift Change'];

    const { userDetails } = useStore();


    const LeaveFormMenu : form = [
        { label: 'Leave Type', name: 'leaveTypeId', value: '', type: 'select', menu: leaveTypeList, disabled: false, isError: false, canBeEmpty: false, 
            schema: z.string().min(1, { message: 'Leave Type is required' }) 
        },
        { label: 'Leave Date', name: 'leaveDate', value: undefined, type: 'date', disabled: false, isError: false, canBeEmpty: false, schema: z.object({
            from: z.date(),
            to: z.date()
        }) },
        { label: 'Date Type', name: 'dateType', value: '', type: 'radio', menu: dateTypeOption, disabled: false, isError: false, canBeEmpty: false, schema: z.string().min(1, { message: 'Date Type is required' }) },
        { label: 'Leave Session', name: 'leaveSession', value: '', type: 'select', menu: leaveSessionOption, disabled: false, isError: false, canBeEmpty: false, schema: z.string().min(1, { message: 'Leave Session is required' }) },
        { label: 'Remarks', name: 'remarks', value: '', type: 'textarea', disabled: false, isError: false, canBeEmpty: true, schema: z.string().optional() },
        { label: 'Attachment', name: 'attachment', value: '', type: 'file', disabled: false, isError: false, canBeEmpty: true, schema: z.any().optional() },
    ];

    const ShiftChangeFormMenu : form = [
        { label: 'Shift Change Date', name: 'shiftChangeDate', value: undefined, type: 'date', disabled: false, isError: false, canBeEmpty: false, schema: z.object({
            from: z.date(),
            to: z.date()
        }) },
    ];

    const [activeTab, setActiveTab] = useState<tabMenuType>('Leave');
    const [currentFormMenu, setCurrentFormMenu] = useState<form>(LeaveFormMenu);

    const formSchemaObject: Record<string, z.ZodType<any, any, any> & { _def: { typeName: string } }> = currentFormMenu.reduce((acc, field) => {
        if (field.schema) acc[field.name] = field.schema;
        return acc;
    }, {} as Record<string, z.ZodType<any, any, any> & { _def: { typeName: string } }>)

    const formSchema = z.object(formSchemaObject)

    const LeaveForm = useForm<z.infer<typeof formSchema>>({
        resolver: zodResolver(formSchema)
    })

    useEffect(() => {
        const fetchLeaveRemainingDays = async () => {
            const response: LeaveRemainingDaysResponse = await axiosInstance.get("/leave/leave-remaining-days");
            setLeaveRemainingDays(response.data.leaveBalance)
        }
        fetchLeaveRemainingDays();
    }, []);

    useEffect(() => {
        const fetchLeaveTypeList = async () => {
            const response: LeaveTypeOptionResponse = await axiosInstance.get("/leave/leave-type-option");
            const leaveTypeList = response.data.leaveTypeList.map((leaveType) => ({
                id: leaveType.id,
                name: leaveType.name
            }));
            setLeaveTypeList(leaveTypeList);
            setCurrentFormMenu(LeaveFormMenu.map(e => {
                if (e.label === "Leave Type") {
                    e.menu = leaveTypeList;
                }
                return e;
            }));
        }
        fetchLeaveTypeList();
    }, []);

    useEffect(() => {
        const dateType = LeaveForm.watch("dateType");
        
        if (!dateType) return;
        
        const isDay = dateType == 1
        const formMenu = currentFormMenu.map(e => {
            if (e.label === "Leave Session") {
                return {
                    ...e,
                    disabled: false,
                    menu: isDay ? leaveSessionOption.filter(option => option.name == "Full Day") : leaveSessionOption.filter(option => option.name != "Full Day")
                }
            }
            return e
        })
        setCurrentFormMenu(formMenu)
        LeaveForm.setValue("leaveSession", isDay ? "3" : null)

    }, [LeaveForm.watch("dateType")]);

    useEffect(() => {
        if (activeTab === 'Leave') {
            setCurrentFormMenu(LeaveFormMenu);
            LeaveForm.reset();
        } else if (activeTab === 'Shift Change') {
            setCurrentFormMenu(ShiftChangeFormMenu);
            LeaveForm.reset();
        }
    }, [activeTab])

    useEffect(() => {
        const leaveTypeId = LeaveForm.watch("leaveTypeId");
        const activeLeaveRemainingDays = leaveRemainingDays.find(e => e.leaveTypeId == leaveTypeId);
        setActiveLeaveRemainingDays(activeLeaveRemainingDays || null);
    }, [LeaveForm.watch("leaveTypeId")])

    useEffect(() => {
        const leaveDate = LeaveForm.watch("leaveDate");
        const dateType = LeaveForm.watch("dateType");
        if (!leaveDate || !dateType) return;
        let daysRequested = 0;
        if (dateType == 2)  {
            daysRequested = 0.5;
            const isSameDate = leaveDate.from.getTime() === leaveDate.to.getTime();
            if (!isSameDate) LeaveForm.setValue('leaveDate', {
                from: leaveDate.from,
                to: leaveDate.from
            })
        }
        else daysRequested = (leaveDate.to.getTime() - leaveDate.from.getTime()) / (1000 * 60 * 60 * 24) + 1;
        setUseLeaveDays(daysRequested);
    }, [LeaveForm.watch("leaveDate"), LeaveForm.watch("dateType")])
    
    
    const onSubmit = async (data: z.infer<typeof formSchema>) => {
        const currentFormMenu = activeTab === 'Leave' ? LeaveFormMenu : ShiftChangeFormMenu;
        const defaultValues = currentFormMenu.reduce((acc, field) => {
                acc[field.name] = field.value;
                return acc;
            }, {} as Record<string, any>);
        const isSameData = data["leaveDate"].from.getTime() === data["leaveDate"].to.getTime();
        const daysRequested = isSameData ? 1 : (data["leaveDate"].to.getTime() - data["leaveDate"].from.getTime()) / (1000 * 60 * 60 * 24) + 1;
        
        // Create FormData for file upload support
        const formData = new FormData();
        formData.append('userId', userDetails?.userId?.toString() || '');
        formData.append('startDate', data["leaveDate"].from.toISOString());
        formData.append('endDate', data["leaveDate"].to.toISOString());
        formData.append('daysRequested', daysRequested.toString());
        formData.append('leaveTypeId', data["leaveTypeId"]);
        formData.append('dateType', data["dateType"]);
        formData.append('leaveSession', data["leaveSession"]);
        if (data["remarks"]) {
            formData.append('remarks', data["remarks"]);
        }
        
        // Handle file attachment
        if (data["attachment"] && data["attachment"] instanceof FileList && data["attachment"].length > 0) {
            formData.append('file', data["attachment"][0]);
        }
                
        await axiosInstance.post("/leave", formData, {
            headers: {
                'Content-Type': 'multipart/form-data',
            },
        });
        setLeaveRemainingDays(leaveRemainingDays.map(e => {
            if (e.leaveTypeId == data["leaveTypeId"]) {
                return {
                    ...e,
                    remainingDays: e.remainingDays - daysRequested
                }
            }
            return e;
        }));
        setUseLeaveDays(0);
        LeaveForm.reset(defaultValues);    
    }

    return (
        <div className="request-form w-[320px] min-h-[520px] px-6 py-4 rounded-[12px] shadow-md flex flex-col justify-between">
            <div className="top-wrapper">
                <div className="request-form-title text-[#357a67] text-[22px] font-bold">Request Form</div>
                <div className="mt-2">
                    <TabSelector tab={activeTab} tabMenu={tabMenu} setActiveTab={setActiveTab} />
                </div>
                <div className="mt-6">
                    <ShiftChangeForm form={LeaveForm} formField={currentFormMenu} onSubmit={onSubmit} />
                </div>
            </div>
            <div className="bottom-wrapper flex flex-col gap-3 pt-5">
                <div className="leave-result-wrapper">
                    { 
                        activeLeaveRemainingDays &&  useLeaveDays > 0 && 
                            <div className="active-remaining-days bg-black text-white rounded-[8px] py-2 px-4">
                            <div className="active-remaining-days-item">
                                { activeLeaveRemainingDays &&
                                    <div className="flex items-center gap-2">
                                        <p className="text-white text-[12px]">Remaining Days:</p>
                                        <p className={`text-[12px] font-bold ${useLeaveDays > (activeLeaveRemainingDays?.remainingDays || 0) ? 'text-[#FF0000]' : 'text-[#39F3BE]'}`}>{activeLeaveRemainingDays?.remainingDays} {activeLeaveRemainingDays?.remainingDays > 1 ? 'Days' : 'Day'}</p>
                                    </div>
                                }
                            </div>
                            <div className="active-use-leave-days-item pt-1">
                                { useLeaveDays > 0 &&
                                    <div className="flex items-center gap-2">
                                        <p className="text-white text-[12px]">Leave:</p>
                                        <p className={`text-[12px] font-bold ${useLeaveDays > (activeLeaveRemainingDays?.remainingDays || 0) ? 'text-[#FF0000]' : 'text-[#39F3BE]'}`}>{useLeaveDays} {useLeaveDays > 1 ? 'Days' : 'Day'}</p>
                                    </div>
                                }
                            </div>
                        </div>
                    }
                </div>
                <button type="submit" disabled={useLeaveDays > (activeLeaveRemainingDays?.remainingDays || 0)} form="shift-change-form" className="w-full h-[40px] bg-[#174C3D] text-white rounded-[8px] cursor-pointer disabled:bg-[#EAEAEA] disabled:text-[#999999] disabled:cursor-not-allowed">Submit</button>
            </div>
        </div>
    )
}

export default RequestForm;

