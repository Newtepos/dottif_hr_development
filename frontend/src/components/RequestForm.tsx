import { useState, useEffect } from 'react';
import TabSelector from './TabSelector';
import LeaveForm from './LeaveForm';
import ShiftChangeForm from './ShiftChangeForm';
import type { DateRange } from "react-day-picker";
import { z } from 'zod';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';


type formItem = {
    label: string;
    value: string | number | boolean | DateRange | undefined | Date;
    type: 'date' | 'text' | 'textarea' | 'select' | 'radio';
    menu?: string[];
    disabled?: boolean;
    isError?: boolean;
    canBeEmpty?: boolean;
    schema?: z.ZodType<any, any, any> & { _def: { typeName: string } };
};

type form = formItem[];
type tabMenuType = 'Leave' | 'Shift Change';

const RequestForm = () => {
    const tabMenu : tabMenuType[] = ['Leave', 'Shift Change'];

    const LeaveFormMenu : form = [
        { label: 'Leave Type', value: '', type: 'select', menu: ['Vacation Leave', 'Sick Leave', 'Other Leave'], disabled: false, isError: false, canBeEmpty: false, schema: z.enum(['Vacation Leave', 'Sick Leave', 'Other Leave'], { required_error: 'Leave Type is required' }) },
        { label: 'Leave Date', value: undefined, type: 'date', disabled: false, isError: false, canBeEmpty: false, schema: z.object({
            from: z.date(),
            to: z.date()
        }) },
        { label: 'Date Type', value: '', type: 'radio', menu: ['Day', 'Half Day'], disabled: false, isError: false, canBeEmpty: false, schema: z.enum(['Day', 'Half Day'], { required_error: 'Date Type is required' }) },
        { label: 'Leave Session', value: '', type: 'select', menu: ['First Half', 'Second Half', 'Full Day'], disabled: false, isError: false, canBeEmpty: false, schema: z.enum(['First Half', 'Second Half', 'Full Day'], { required_error: 'Leave Session is required' }) },
        { label: 'Remarks', value: '', type: 'textarea', disabled: false, isError: false, canBeEmpty: true, schema: z.string().optional() },
    ];

    const ShiftChangeFormMenu : form = [
        { label: 'Shift Change Date', value: undefined, type: 'date', disabled: false, isError: false, canBeEmpty: false, schema: z.object({
            from: z.date(),
            to: z.date()
        }) },
    ];

    const [activeTab, setActiveTab] = useState<tabMenuType>('Leave');
    const [currentFormMenu, setCurrentFormMenu] = useState<form>(LeaveFormMenu);

    const formSchemaObject: Record<string, z.ZodType<any, any, any> & { _def: { typeName: string } }> = currentFormMenu.reduce((acc, field) => {
        if (field.schema) acc[field.label] = field.schema;
        return acc;
    }, {} as Record<string, z.ZodType<any, any, any> & { _def: { typeName: string } }>)

    const formSchema = z.object(formSchemaObject)

    const LeaveForm = useForm<z.infer<typeof formSchema>>({
        resolver: zodResolver(formSchema)
    })

    useEffect(() => {
        const dateType = LeaveForm.watch("Date Type");
        const formMenu = currentFormMenu.map(e => {
            if (e.label === "Leave Session") {
                e.disabled = dateType === 'Day'
            }
            return e
        })
        setCurrentFormMenu(formMenu)
        LeaveForm.setValue("Leave Session", dateType === 'Day' ? "Full Day" : "")
    }, [LeaveForm.watch("Date Type")]);

    useEffect(() => {
        if (activeTab === 'Leave') {
            setCurrentFormMenu(LeaveFormMenu);
            LeaveForm.reset();
        } else if (activeTab === 'Shift Change') {
            setCurrentFormMenu(ShiftChangeFormMenu);
            LeaveForm.reset();
        }
    }, [activeTab])

    const onSubmit = (data: z.infer<typeof formSchema>) => {
        console.log(data);
        const currentFormMenu = activeTab === 'Leave' ? LeaveFormMenu : ShiftChangeFormMenu;
        const defaultValues = currentFormMenu.reduce((acc, field) => {
                acc[field.label] = field.value;
                return acc;
            }, {} as Record<string, any>);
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

