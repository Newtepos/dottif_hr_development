import { useState } from 'react';
import TabSelector from './TabSelector';
import LeaveForm from './LeaveForm';
import ShiftChangeForm from './ShiftChangeForm';
import type { DateRange } from "react-day-picker";
import { z } from 'zod';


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


const RequestForm = () => {
    type tabMenuType = 'Leave' | 'Shift Change';
    const tabMenu : tabMenuType[] = ['Leave', 'Shift Change'];
    const [activeTab, setActiveTab] = useState<tabMenuType>('Leave');


    const formMenu : form = [
        { label: 'Leave Type', value: '', type: 'select', menu: ['Vacation Leave', 'Sick Leave', 'Other Leave'], disabled: false, isError: false, canBeEmpty: false, schema: z.enum(['Vacation Leave', 'Sick Leave', 'Other Leave'], { required_error: 'Leave Type is required' }) },
        { label: 'Leave Date', value: undefined, type: 'date', disabled: false, isError: false, canBeEmpty: false, schema: z.object({
            from: z.date(),
            to: z.date()
        }) },
        { label: 'Date Type', value: 'Day', type: 'radio', menu: ['Day', 'Half Day'], disabled: false, isError: false, canBeEmpty: false, schema: z.enum(['Day', 'Half Day'], { required_error: 'Date Type is required' }) },
        { label: 'Leave Session', value: '', type: 'select', menu: ['First Half', 'Second Half', 'Full Day'], disabled: false, isError: false, canBeEmpty: false, schema: z.enum(['First Half', 'Second Half', 'Full Day'], { required_error: 'Leave Session is required' }) },
        { label: 'Remarks', value: '', type: 'textarea', disabled: false, isError: false, canBeEmpty: true, schema: z.string().optional() },
    ];

    const formSchemaObject: Record<string, z.ZodType<any, any, any> & { _def: { typeName: string } }> = formMenu.reduce((acc, field) => {
        if (field.schema) acc[field.label] = field.schema;
        return acc;
    }, {} as Record<string, z.ZodType<any, any, any> & { _def: { typeName: string } }>)

    const formSchema = z.object(formSchemaObject)


    const [form, setForm] = useState<form>(formMenu);

    const handleChange = (label: string, value: string | number | boolean | DateRange | undefined | Date) => {
        const newForm = form.map(f => f.label === label ? { ...f, value, isError: false } : f);
        if (label === 'Date Type') {
            const LeaveSession = newForm.find(f => f.label === 'Leave Session');
            if (value === 'Day') {
                if (LeaveSession) {
                    LeaveSession.value = 'Full Day';
                    LeaveSession.disabled = true;
                }
            } else {
                if (LeaveSession) {
                    LeaveSession.value = 'First Half';
                    LeaveSession.disabled = false;
                }
            }
        }
           
        setForm(newForm);
    }

    const onSubmit = () => {
        const newForm = form.map(e => {
            if ((e.value === '' || e.value === null || e.value === undefined) && !e.canBeEmpty) {
                return { ...e, isError: true }
            }
            return e;
        })
        const isFormValid = newForm.every(e => !e.isError);
        if (!isFormValid) console.log('error');
        setForm(newForm);
    }

    return (
        <div className="request-form w-[320px] h-[520px] px-6 py-4 rounded-[12px] shadow-md flex flex-col justify-between">
            <div className="top-wrapper">
                <div className="request-form-title text-[#174C3D] text-[22px] font-bold">Request Form</div>
                <div className="mt-2">
                    <TabSelector tab={activeTab} tabMenu={tabMenu} setActiveTab={setActiveTab} />
                </div>
                <div className="mt-6">
                    { activeTab === 'Leave' && <LeaveForm form={form} onChange={handleChange} /> }
                    { activeTab === 'Shift Change' && <ShiftChangeForm formSchema={formSchema} formField={formMenu} /> }
                </div>
            </div>
            <div className="bottom-wrapper">
                <button type="submit" form="shift-change-form" className="w-full h-[40px] bg-[#174C3D] text-white rounded-[8px] cursor-pointer">Submit</button>
            </div>
        </div>
    )
}

export default RequestForm;

