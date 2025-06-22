import { useState, useEffect } from 'react';
import TabSelector from './TabSelector';
import ShiftChangeForm from './ShiftChangeForm';
import { z } from 'zod';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useStore } from '@/store';
import type { formItem, LeaveType } from '@/types/form';
import axiosInstance from "@/utils/axios";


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
                e.disabled = isDay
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
    
    const onSubmit = async (data: z.infer<typeof formSchema>) => {
        const currentFormMenu = activeTab === 'Leave' ? LeaveFormMenu : ShiftChangeFormMenu;
        const defaultValues = currentFormMenu.reduce((acc, field) => {
                acc[field.label] = field.value;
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
        
        console.log('Submitting form data:', Object.fromEntries(formData.entries()));
        
        await axiosInstance.post("/leave", formData, {
            headers: {
                'Content-Type': 'multipart/form-data',
            },
        });
        LeaveForm.reset(defaultValues);

    }

    return (
        <div className="request-form w-[320px] h-[520px] px-6 py-4 rounded-[12px] shadow-md flex flex-col justify-between">
            <div className="top-wrapper">
                <div className="request-form-title text-[#357a67] text-[22px] font-bold">Request Form</div>
                <div className="mt-2">
                    <TabSelector tab={activeTab} tabMenu={tabMenu} setActiveTab={setActiveTab} />
                </div>
                <div className="mt-6">
                    <ShiftChangeForm form={LeaveForm} formField={currentFormMenu} onSubmit={onSubmit} />
                </div>
            </div>
            <div className="bottom-wrapper">
                <button type="submit" form="shift-change-form" className="w-full h-[40px] bg-[#174C3D] text-white rounded-[8px] cursor-pointer">Submit</button>
            </div>
        </div>
    )
}

export default RequestForm;

