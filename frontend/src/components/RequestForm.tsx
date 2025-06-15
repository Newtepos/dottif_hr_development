import { useState } from 'react';
import TabSelector from './TabSelector';
import LeaveForm from './LeaveForm';

const RequestForm = () => {
    type tabMenuType = 'Leave' | 'Shift Change';
    const tabMenu : tabMenuType[] = ['Leave', 'Shift Change'];
    const [activeTab, setActiveTab] = useState<tabMenuType>('Leave');

    type formItem = {
        label: string;
        value: string | number | boolean;
        type: 'date' | 'text' | 'textarea' | 'select' | 'radio';
        menu?: string[];
    };
    type form = formItem[];
    
    const formMenu : form = [
        { label: 'Leave Type', value: '', type: 'select', menu: ['Vacation Leave', 'Sick Leave', 'Other Leave'] },
        { label: 'Date Type', value: '', type: 'radio', menu: ['Day', 'Half Day'] },
        { label: 'Leave Session', value: '', type: 'select', menu: ['First Half', 'Second Half', 'Full Day'] },
        { label: 'Remarks', value: '', type: 'textarea' },
    ];

    const [form, setForm] = useState<form>(formMenu);

    const handleSubmit = () => {
        console.log(form);
    }

    return (
        <div className="request-form w-[288px] h-[520px] px-6 py-4 rounded-[12px] shadow-md flex flex-col justify-between">
            <div className="top-wrapper">
                <div className="request-form-title text-[#174C3D] text-[22px] font-bold">Request Form</div>
                <div className="mt-2">
                    <TabSelector tab={activeTab} tabMenu={tabMenu} setActiveTab={setActiveTab} />
                </div>
                <div className="mt-3">
                    { activeTab === 'Leave' && <LeaveForm form={form} setForm={setForm} /> }
                    { activeTab === 'Shift Change' && <div>Shift</div> }
                </div>
            </div>
            <div className="bottom-wrapper">
                <button className="w-full h-[40px] bg-[#174C3D] text-white rounded-[8px] cursor-pointer" onClick={handleSubmit}>Submit</button>
            </div>
        </div>
    )
}

export default RequestForm;

