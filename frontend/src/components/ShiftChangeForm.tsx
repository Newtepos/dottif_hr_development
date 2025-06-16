import { z } from "zod"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Button } from "@/components/ui/button"
import { Input } from "./ui/input"

const shiftChangeFormSchema = z.object({
    project: z.string({ required_error: "Project is required" }),
})

const ShiftChangeForm = () => {
    const form = useForm<z.infer<typeof shiftChangeFormSchema>>({
        resolver: zodResolver(shiftChangeFormSchema),
    })

    const onSubmit = (data: z.infer<typeof shiftChangeFormSchema>) => {
        console.log(data)
    }

    return (
        <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
                <FormField
                    control={form.control}
                    name="project"
                    render={({ field }) => (
                        <FormItem>
                            <FormLabel>Project</FormLabel>
                            <FormControl>
                                <Select onValueChange={field.onChange} defaultValue={field.value}>
                                    <SelectTrigger>
                                        <SelectValue placeholder="Select a project" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="project1">Project 1</SelectItem>
                                        <SelectItem value="project2">Project 2</SelectItem>
                                    </SelectContent>
                                </Select>
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                    )}
                />
                <Button type="submit" className="cursor-pointer">Submit</Button>
            </form>
        </Form>
    )
}

export default ShiftChangeForm;