import { useState, useCallback, useEffect, useMemo } from 'react';
import { useForm, type UseFormReturn } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  contactService,
  type ContactPayload,
  type ContactResponse,
  type SupportCategory,
} from '@/services/contactService';
import { useLanguage } from '@/hooks/useLanguage';
import { t, type TranslationKey } from '@/lib/languageService';

export const SUPPORT_CATEGORIES: { value: SupportCategory; labelKey: TranslationKey }[] = [
  { value: 'general', labelKey: 'categoryGeneral' },
  { value: 'billing', labelKey: 'categoryBilling' },
  { value: 'technical', labelKey: 'categoryTechnical' },
  { value: 'delivery', labelKey: 'categoryDelivery' },
  { value: 'account', labelKey: 'categoryAccount' },
];

export function createContactFormSchema(locale: Parameters<typeof t>[1] = 'en') {
  return z.object({
    subject: z
      .string()
      .min(5, t('subjectTooShort', locale))
      .max(100, t('subjectTooLong', locale)),
    category: z.enum(
      ['general', 'billing', 'technical', 'delivery', 'account'],
      { error: t('categoryRequired', locale) },
    ),
    message: z
      .string()
      .min(20, t('messageTooShort', locale))
      .max(2000, t('messageTooLong', locale)),
  });
}

export const contactFormSchema = createContactFormSchema();

export type ContactFormValues = z.infer<typeof contactFormSchema>;

export interface UseContactFormReturn {
  form: UseFormReturn<ContactFormValues>;
  isSubmitting: boolean;
  isSuccess: boolean;
  ticketId: string | null;
  attachment: File | null;
  attachmentError: string | null;
  handleAttachmentChange: (file: File | null) => void;
  onSubmit: (values: ContactFormValues) => Promise<void>;
  resetForm: () => void;
}

const MAX_FILE_SIZE_MB = 5;
const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'application/pdf'];

/**
 * useContactForm — orchestrates the support ticket submission flow.
 * Validates with Zod, encodes attachment to base64, calls contactService,
 * and manages success/error state.
 */
export function useContactForm(): UseContactFormReturn {
  const { locale } = useLanguage();
  const schema = useMemo(() => createContactFormSchema(locale), [locale]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [ticketId, setTicketId] = useState<string | null>(null);
  const [attachment, setAttachment] = useState<File | null>(null);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);

  const form = useForm<ContactFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      subject: '',
      category: undefined,
      message: '',
    },
    mode: 'onSubmit',
  });

  useEffect(() => {
    form.clearErrors();
  }, [form.clearErrors, locale]);

  const handleAttachmentChange = useCallback((file: File | null) => {
    setAttachmentError(null);
    if (!file) {
      setAttachment(null);
      return;
    }
    if (!ALLOWED_TYPES.includes(file.type)) {
      setAttachmentError(t('attachmentTypeError', locale));
      return;
    }
    if (file.size > MAX_FILE_SIZE_MB * 1024 * 1024) {
      setAttachmentError(t('attachmentSizeError', locale, { size: MAX_FILE_SIZE_MB }));
      return;
    }
    setAttachment(file);
  }, [locale]);

  const encodeToBase64 = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });

  const onSubmit = useCallback(
    async (values: ContactFormValues) => {
      setIsSubmitting(true);
      try {
        let attachmentBase64: string | null = null;
        let attachmentName: string | null = null;

        if (attachment) {
          attachmentBase64 = await encodeToBase64(attachment);
          attachmentName = attachment.name;
        }

        const payload: ContactPayload = {
          ...values,
          attachment: attachmentBase64,
          attachmentName,
        };

        const response: ContactResponse =
          await contactService.submitTicket(payload);

        setTicketId(response.ticketId);
        setIsSuccess(true);
        form.reset();
        setAttachment(null);
      } finally {
        setIsSubmitting(false);
      }
    },
    [attachment, form],
  );

  const resetForm = useCallback(() => {
    setIsSuccess(false);
    setTicketId(null);
    setAttachment(null);
    setAttachmentError(null);
    form.reset();
  }, [form]);

  return {
    form,
    isSubmitting,
    isSuccess,
    ticketId,
    attachment,
    attachmentError,
    handleAttachmentChange,
    onSubmit,
    resetForm,
  };
}