import type { DateRange } from "react-day-picker";

type formItem = {
    label: string;
    value: string | number | boolean | DateRange | undefined | Date;
    type: formItemType;
    menu?: string[];
    disabled?: boolean;
    isError?: boolean;
}
type formItemType = 'date' | 'text' | 'textarea' | 'select' | 'radio';
type form = formItem[];

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea";
import SelectCalendar from "@/components/ui/select-calendar";


const LeaveForm = ({ form, onChange }: { form: form, onChange: (label: string, value: string | number | boolean | DateRange | undefined | Date) => void }) => {
    const inputBoxStyle = `w-[170px]`;
    return (
        <div className="flex flex-col gap-3">
            {form.map((item) => (
                <div key={item.label} className="flex flex-row gap-2 justify-between items-center">
                    <label className="text-xs font-bold">{item.label}</label>
                    <div className={inputBoxStyle}>
                        {item.type === 'select' && (
                            <Select
                                value={item.value as string}
                                onValueChange={(value) => { onChange(item.label, value)}}
                            >
                                <SelectTrigger className={`text-xs w-full bg-white ${item.isError ? 'border-red-500' : ''}`} disabled={item.disabled}>
                                    <SelectValue placeholder={item.label}/>
                                </SelectTrigger>
                                <SelectContent className="w-full">
                                    {item.menu?.map((menuItem) => (
                                        <SelectItem key={menuItem} value={menuItem} className="text-xs">{menuItem}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        )}
                        {item.type === 'radio' && (
                            <RadioGroup
                                value={item.value as string}
                                onValueChange={(value) => {
                                    onChange(item.label, value)
                                }}
                                className="flex flex-row gap-2 min-h-[32px]"
                            >
                                {item.menu?.map((menuItem) => (
                                    <div key={menuItem} className="flex flex-row gap-2 items-center">
                                        <RadioGroupItem key={menuItem} value={menuItem} className="text-xs cursor-pointer" id={menuItem}/>
                                        <Label htmlFor={menuItem} className="text-xs cursor-pointer">{menuItem}</Label>
                                    </div>
                                ))}
                            </RadioGroup>
                        )}
                        {item.type === 'textarea' && (
                            <Textarea 
                                placeholder={item.label} 
                                value={item.value as string} 
                                rows={3} 
                                cols={10} 
                                className={`!text-xs bg-white ${inputBoxStyle} h-[76px]`} 
                                onChange={(e) => {  onChange(item.label, e.target.value) }} 
                            />
                        )}
                        {item.type === 'date' && (
                            <SelectCalendar 
                                value={item.value as DateRange | undefined}
                                onChange={(value) => {
                                    onChange(item.label, value || new Date())
                                }}
                                isError={item.isError}
                            />
                        )}
                    </div>
                </div>
            ))}
        </div>
    )
}

export default LeaveForm;