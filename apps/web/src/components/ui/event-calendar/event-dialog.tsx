import { useEffect, useState } from "react";
import dayjs from "dayjs";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useLingui } from "@lingui/react/macro";

import { cn } from "@/lib/utils";
import { translateDynamic } from "@/lib/dynamic-messages";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DirtyGuardDialog } from "@/components/ui/dirty-guard-dialog";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { COLOR_LABELS, EVENT_COLORS, eventDotClasses } from "./colors";
import { getEventLabel, EventTypeIcon } from "./event-types";
import { OrganizationField } from "./organization-field";
import { PlaceField } from "./place-field";
import {
  EVENT_TYPES,
  eventTypeSchema,
  type CalendarEvent,
  type CalendarEventRange,
  type EventColor,
} from "./types";

const DATETIME_FORMAT = "YYYY-MM-DDTHH:mm";

const placeSchema = z.object({
  name: z.string().min(1),
  address: z.string().min(1),
  lat: z.number(),
  lng: z.number(),
});

const eventFormSchema = z
  .object({
    title: z.string().min(1, "Title is required"),
    description: z.string(),
    startDate: z.string().min(1),
    endDate: z.string().min(1),
    allDay: z.boolean(),
    color: z.enum(EVENT_COLORS as [EventColor, ...EventColor[]]),
    type: eventTypeSchema.nullable(),
    place: placeSchema.nullable(),
    organizationId: z.string(),
  })
  .refine((data) => dayjs(data.endDate).isAfter(dayjs(data.startDate)), {
    error: "End date must be after start date",
    path: ["endDate"],
  });

type EventFormValues = z.infer<typeof eventFormSchema>;

export type EventDialogState =
  | { mode: "create"; range: CalendarEventRange }
  | { mode: "edit"; event: CalendarEvent }
  | null;

function stateToDefaultValues(
  state: EventDialogState,
  defaultOrganizationId: string,
): EventFormValues {
  if (state?.mode === "edit") {
    const { event } = state;
    return {
      title: event.title,
      description: event.description ?? "",
      startDate: dayjs(event.startDate).format(DATETIME_FORMAT),
      endDate: dayjs(event.endDate).format(DATETIME_FORMAT),
      allDay: !!event.allDay,
      color: event.color,
      type: event.type,
      organizationId: event.organization.id,
      place: event.place,
    };
  }

  const start = state?.mode === "create" ? dayjs(state.range.start) : dayjs();
  const allDay = state?.mode === "create" ? !!state.range.allDay : false;

  return {
    title: "",
    description: "",
    startDate: start.format(DATETIME_FORMAT),
    endDate: start.add(1, "hour").format(DATETIME_FORMAT),
    allDay,
    color: "blue",
    type: null,
    organizationId: defaultOrganizationId,
    place: null,
  };
}

interface EventDialogProps {
  state: EventDialogState;
  defaultOrganizationId: string;
  onOpenChange: (open: boolean) => void;
  onSubmit: (event: CalendarEvent) => void | Promise<void>;
  onDelete: (id: string) => void | Promise<void>;
  deleteSummary?: React.ReactNode;
  deleteDisabled?: boolean;
}

export function EventDialog({
  state,
  defaultOrganizationId,
  onOpenChange,
  onSubmit,
  onDelete,
  deleteSummary,
  deleteDisabled = false,
}: EventDialogProps) {
  const { t } = useLingui();

  // Keep rendering the last non-null state while the dialog plays its close
  // animation, so the content doesn't flicker/reset before it's done fading out.
  const [content, setContent] = useState(state);
  useEffect(() => {
    if (state !== null) setContent(state);
  }, [state]);

  const isEdit = content?.mode === "edit";

  const {
    register,
    control,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<EventFormValues>({
    resolver: zodResolver(eventFormSchema),
    defaultValues: stateToDefaultValues(content, defaultOrganizationId),
  });

  const [isDeleting, setIsDeleting] = useState(false);

  const allDay = watch("allDay");

  useEffect(() => {
    if (state !== null) reset(stateToDefaultValues(state, defaultOrganizationId));
  }, [state, defaultOrganizationId, reset]);

  const submit = async (values: EventFormValues) => {
    const start = values.allDay ? dayjs(values.startDate).startOf("day") : dayjs(values.startDate);
    const end = values.allDay ? dayjs(values.endDate).endOf("day") : dayjs(values.endDate);

    await onSubmit({
      id: isEdit ? content.event.id : crypto.randomUUID(),
      title: values.title,
      description: values.description || undefined,
      startDate: start.toDate(),
      endDate: end.toDate(),
      allDay: values.allDay,
      color: values.color,
      type: values.type,
      place: values.place,
      // Those are mock values only to have a single interface between this component & others
      organization: isEdit
        ? content.event.organization
        : { id: values.organizationId, name: "", slug: "" },
      createdAt: isEdit ? content.event.createdAt : new Date(),
      createdBy: isEdit ? content.event.createdBy : "",
      createdByName: isEdit ? content.event.createdByName : "",
    });
  };

  const handleDelete = async (e: React.MouseEvent) => {
    if (!isEdit) return;
    e.preventDefault();
    setIsDeleting(true);
    try {
      await onDelete(content.event.id);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <DirtyGuardDialog open={state !== null} onOpenChange={onOpenChange} isDirty={isDirty}>
      <DialogContent className="flex max-h-[85vh] flex-col overflow-hidden sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{isEdit ? t`Edit event` : t`New event`}</DialogTitle>
          <DialogDescription className="sr-only">
            {isEdit ? t`Edit event` : t`New event`}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(submit)} className="grid min-h-0 flex-1 grid-rows-[1fr_auto]">
          <ScrollArea className="-mx-4 min-h-0 px-4">
            <FieldGroup className="pb-4">
              <Field>
                <FieldLabel htmlFor="event-title">{t`Title`}</FieldLabel>
                <Input id="event-title" {...register("title")} />
                <FieldError>
                  {errors.title && translateDynamic(t, errors.title.message!)}
                </FieldError>
              </Field>

              <Field>
                <FieldLabel htmlFor="event-place">{t`Place`}</FieldLabel>
                <Controller
                  name="place"
                  control={control}
                  render={({ field }) => (
                    <PlaceField id="event-place" value={field.value} onChange={field.onChange} />
                  )}
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="event-organization">{t`Project`}</FieldLabel>
                <Controller
                  name="organizationId"
                  control={control}
                  render={({ field }) => (
                    <OrganizationField
                      disabled={isEdit}
                      id="event-organization"
                      value={field.value}
                      onChange={field.onChange}
                    />
                  )}
                />
              </Field>

              <Field orientation="horizontal">
                <FieldLabel htmlFor="event-start">{t`Start`}</FieldLabel>
                <Input
                  disabled={allDay}
                  id="event-start"
                  type="datetime-local"
                  {...register("startDate")}
                />
              </Field>

              <Field orientation="horizontal">
                <FieldLabel htmlFor="event-end">{t`End`}</FieldLabel>
                <Input
                  disabled={allDay}
                  id="event-end"
                  type="datetime-local"
                  {...register("endDate")}
                />
              </Field>
              <FieldError>
                {errors.endDate && translateDynamic(t, errors.endDate.message!)}
              </FieldError>

              <Field orientation="horizontal">
                <FieldLabel htmlFor="event-all-day" className="gap-2">
                  <input
                    id="event-all-day"
                    type="checkbox"
                    className="size-3.5"
                    {...register("allDay")}
                  />
                  {t`All day`}
                </FieldLabel>
              </Field>

              <Field>
                <FieldLabel htmlFor="event-color">{t`Color`}</FieldLabel>
                <Controller
                  name="color"
                  control={control}
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger id="event-color" className="w-full">
                        <SelectValue>
                          {() => (
                            <>
                              <span
                                className={cn(
                                  "mr-1.5 inline-block size-2 rounded-full",
                                  eventDotClasses[field.value],
                                )}
                              />
                              {t(COLOR_LABELS[field.value])}
                            </>
                          )}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {EVENT_COLORS.map((color) => (
                          <SelectItem key={color} value={color}>
                            <span
                              className={cn(
                                "mr-1.5 inline-block size-2 rounded-full",
                                eventDotClasses[color],
                              )}
                            />
                            {t(COLOR_LABELS[color])}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="event-type">{t`Type`}</FieldLabel>
                <Controller
                  name="type"
                  control={control}
                  render={({ field }) => (
                    <Select
                      value={field.value ?? "none"}
                      onValueChange={(next) =>
                        field.onChange(next === "none" ? null : eventTypeSchema.parse(next))
                      }
                    >
                      <SelectTrigger id="event-type" className="w-full">
                        <SelectValue>
                          {() => {
                            if (field.value === null) return t`None`;
                            return (
                              <>
                                <EventTypeIcon
                                  type={field.value}
                                  className="mr-1.5 inline-block size-3.5"
                                />
                                {t(getEventLabel(field.value))}
                              </>
                            );
                          }}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">{t`None`}</SelectItem>
                        {EVENT_TYPES.map((type) => {
                          return (
                            <SelectItem key={type} value={type}>
                              <EventTypeIcon type={type} className="mr-1.5 inline-block size-3.5" />
                              {t(getEventLabel(type))}
                            </SelectItem>
                          );
                        })}
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>
            </FieldGroup>
          </ScrollArea>

          <DialogFooter className="items-center sm:justify-between">
            {isEdit ? (
              <AlertDialog>
                <AlertDialogTrigger
                  render={
                    <Button type="button" variant="destructive" size="sm" disabled={isSubmitting} />
                  }
                >
                  {t`Delete`}
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>{t`Delete event?`}</AlertDialogTitle>
                    <AlertDialogDescription>
                      {t`This will permanently delete this event and its folder. This action cannot be undone.`}
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  {deleteSummary}
                  <AlertDialogFooter>
                    <AlertDialogCancel disabled={isDeleting}>{t`Cancel`}</AlertDialogCancel>
                    <AlertDialogAction
                      isLoading={isDeleting}
                      disabled={deleteDisabled}
                      onClick={handleDelete}
                    >
                      {t`Delete`}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <DialogClose
                render={<Button type="button" variant="outline" disabled={isSubmitting} />}
              >
                {t`Cancel`}
              </DialogClose>
              <Button type="submit" isLoading={isSubmitting}>
                {isEdit ? t`Save changes` : t`Save`}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </DirtyGuardDialog>
  );
}
