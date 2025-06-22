import { z } from "zod"
import { Form, FormControl, FormField, FormItem, FormLabel } from "@/components/ui/form"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import SelectCalendar from "@/components/ui/select-calendar";
import { Textarea } from "@/components/ui/textarea"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Label } from "@/components/ui/label"
import type { DateRange } from "react-day-picker"
import type { formItem } from '@/types/form';

const renderFormField = (formItem: formItem, form: any) => {
    return (
        <FormField
            control={form.control}
            name={formItem.name}
            key={formItem.name}
            render={({ field, formState: { errors } }) => (
                <FormItem className="flex flex-row justify-between items-center mb-0">
                    <FormLabel className="text-xs font-bold">{formItem.label}</FormLabel>
                    <FormControl>
                        <div className="max-w-[170px] w-full">
                            {formItem.type === 'select' && (
                                <Select onValueChange={field.onChange} defaultValue={field.value} value={field.value as string} disabled={formItem.disabled}>
                                    <SelectTrigger className={`text-xs w-full bg-white ${errors[formItem.name] ? 'border-red-500' : ''}`}>
                                        <SelectValue placeholder="Select a project" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {formItem.menu?.map(e => <SelectItem key={e.id} className="text-xs" value={e.id.toString()}>{e.name}</SelectItem>)}
                                    </SelectContent>
                                </Select>          
                            )}
                            {formItem.type === 'radio' && (
                                <RadioGroup
                                    value={field.value?.toString()}
                                    onValueChange={(value) => {field.onChange(value)}}
                                    className="flex flex-row gap-2 min-h-[32px]"
                                >
                                    {formItem.menu?.map((menuItem) => (
                                        <div key={menuItem.id} className="flex flex-row gap-2 items-center">
                                            <RadioGroupItem value={menuItem.id.toString()} className={`text-xs cursor-pointer ${errors[formItem.name] ? 'border-red-500' : ''}`} id={menuItem.id.toString()}/>
                                            <Label htmlFor={menuItem.id.toString()} className="text-xs cursor-pointer">{menuItem.name}</Label>
                                        </div>
                                    ))}
                                </RadioGroup>
                            )}
                            {formItem.type === 'textarea' && (
                                <Textarea 
                                    placeholder={formItem.label} 
                                    value={field.value as string} 
                                    rows={3} 
                                    cols={10} 
                                    className={`!text-xs bg-white h-[76px]`} 
                                    onChange={(e) => {  field.onChange(e.target.value) }} 
                                />
                            )}
                            {formItem.type === 'date' && (
                                <SelectCalendar
                                    className={`w-full ${errors[formItem.name] ? 'border-red-500' : ''}`}
                                    value={field.value as DateRange | undefined}
                                    onChange={(value) => { field.onChange(value)}}
                                />
                            )}
                            {formItem.type === 'file' && (
                                <input type="file" className={`w-full ${errors[formItem.name] ? 'border-red-500' : ''} border-1 border-gray-300 rounded-md bg-white text-[12px] text-[#666666] min-h-[32px] px-2 py-2`} onChange={(e) => { field.onChange(e.target.files) }} />
                            )}
                        </div>
                    </FormControl>
                </FormItem>
            )}
        />
    )
}


const ShiftChangeForm = ({ form, formField, onSubmit }: { form: any, formField: formItem[], onSubmit: (data: z.infer<typeof form.formSchema>) => void }) => {

    return (
        <Form {...form}>
            <form id="shift-change-form" onSubmit={form.handleSubmit(onSubmit)} className="space-y-8 flex flex-col gap-3">
                {formField.map( e => renderFormField(e, form))}
            </form>
        </Form>
    )
}

export default ShiftChangeForm;