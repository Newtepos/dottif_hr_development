import { z } from "zod"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import SelectCalendar from "@/components/ui/select-calendar";
import { Textarea } from "@/components/ui/textarea"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Label } from "@/components/ui/label"
import type { DateRange } from "react-day-picker"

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

type FormSchema = z.ZodType<any, any, any> & { _def: { typeName: string } }


const renderFormField = (formItem: formItem, form: any) => {
    return (
        <FormField
            control={form.control}
            name={formItem.label}
            key={formItem.label}
            render={({ field, formState: { errors } }) => (
                <FormItem className="flex flex-row justify-between items-center mb-0">
                    <FormLabel className="text-xs font-bold">{formItem.label}</FormLabel>
                    <FormControl>
                        <div className="max-w-[170px] w-full">
                            {formItem.type === 'select' && (
                                <Select onValueChange={field.onChange} defaultValue={field.value} value={field.value as string}>
                                    <SelectTrigger className={`text-xs w-full bg-white ${errors[formItem.label] ? 'border-red-500' : ''}`}>
                                        <SelectValue placeholder="Select a project" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {formItem.menu?.map(e => <SelectItem key={e} className="text-xs" value={e}>{e}</SelectItem>)}
                                    </SelectContent>
                                </Select>          
                            )}
                            {formItem.type === 'radio' && (
                                <RadioGroup
                                    value={field.value as string}
                                    onValueChange={(value) => {field.onChange(value)}}
                                    className="flex flex-row gap-2 min-h-[32px]"
                                >
                                    {formItem.menu?.map((menuItem) => (
                                        <div key={menuItem} className="flex flex-row gap-2 items-center">
                                            <RadioGroupItem value={menuItem} className="text-xs cursor-pointer" id={menuItem}/>
                                            <Label htmlFor={menuItem} className="text-xs cursor-pointer">{menuItem}</Label>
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
                                    value={field.value as DateRange | undefined}
                                    onChange={(value) => { field.onChange(value || new Date())}}
                                />
                            )}
                        </div>
                    </FormControl>
                    {/* <FormMessage /> */}
                </FormItem>
            )}
        />
    )
}


const ShiftChangeForm = ({ formField }: { formField: formItem[] }) => {
    const formSchemaObject: Record<string, z.ZodType<any, any, any> & { _def: { typeName: string } }> = formField.reduce((acc, field) => {
        if (field.schema) acc[field.label] = field.schema;
        return acc;
    }, {} as Record<string, z.ZodType<any, any, any> & { _def: { typeName: string } }>)

    const formSchema = z.object(formSchemaObject)

    const form = useForm<z.infer<typeof formSchema>>({
        resolver: zodResolver(formSchema),
    })

    const onSubmit = (data: z.infer<typeof formSchema>) => {
        console.log(data)
    }

    return (
        <Form {...form}>
            <form id="shift-change-form" onSubmit={form.handleSubmit(onSubmit)} className="space-y-8 flex flex-col gap-3">
                {formField.map( e => renderFormField(e, form))}
            </form>
        </Form>
    )
}

export default ShiftChangeForm;