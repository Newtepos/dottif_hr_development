type formItem = {
    label: string;
    value: string | number | boolean;
    type: formItemType;
    menu?: string[];
}
type formItemType = 'date' | 'text' | 'textarea' | 'select' | 'radio';
type form = formItem[];

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea";


const LeaveForm = ({ form, setForm }: { form: form, setForm: (form: form) => void }) => {
    return (
        <div className="flex flex-col gap-3">
            {form.map((item) => (
                <div key={item.label} className="flex flex-row gap-2 justify-between items-center">
                    <label className="text-xs font-bold">{item.label}</label>
                    <div className="min-w-[150px]">
                        {item.type === 'select' && (
                            <Select
                                value={item.value as string}
                                onValueChange={(value) => {
                                    setForm(form.map(f =>
                                        f.label === item.label ? { ...f, value } : f
                                    ));
                                }}
                            >
                                <SelectTrigger className="text-xs w-full bg-white">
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
                                    setForm(form.map(f =>
                                        f.label === item.label ? { ...f, value } : f
                                    ));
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
                            <Textarea placeholder={item.label} value={item.value as string} rows={3} onChange={(e) => {
                                setForm(form.map(f =>
                                    f.label === item.label ? { ...f, value: e.target.value } : f
                                ));
                            }} className="text-xs w-full bg-white max-w-[150px]" />
                        )}
                    </div>
                </div>
            ))}
        </div>
    )
}

export default LeaveForm;