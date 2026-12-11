import { z } from "zod";
import { PAYMENT_METHODS, UNIT_STATUSES, UNIT_TYPES } from "./constants";
import { parseMonthKey } from "./format";

const datePattern = /^\d{4}-\d{2}-\d{2}$/;

const dateString = (message: string) =>
  z
    .string()
    .regex(datePattern, message)
    .refine(
      (value) => !Number.isNaN(new Date(`${value}T12:00:00.000Z`).getTime()),
      message,
    );

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Must be ${max} characters or fewer.`)
    .optional()
    .transform((value) => (value && value.length > 0 ? value : null));

export const propertySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Property name must be at least 2 characters.")
    .max(100, "Property name must be 100 characters or fewer."),
  address: z
    .string()
    .trim()
    .min(5, "Enter a full address (at least 5 characters).")
    .max(200, "Address must be 200 characters or fewer."),
  description: optionalText(500),
});

export type PropertyInput = z.infer<typeof propertySchema>;

export const unitSchema = z.object({
  propertyId: z.string().min(1, "Select a property."),
  unitNumber: z
    .string()
    .trim()
    .min(1, "Unit number is required.")
    .max(20, "Unit number must be 20 characters or fewer."),
  type: z.enum(UNIT_TYPES, {
    errorMap: () => ({ message: "Select a valid unit type." }),
  }),
  rentAmount: z.coerce
    .number({ invalid_type_error: "Enter a valid rent amount." })
    .positive("Rent must be greater than zero.")
    .max(1_000_000, "Rent amount is too large."),
  status: z.enum(UNIT_STATUSES, {
    errorMap: () => ({ message: "Select a valid status." }),
  }),
});

export type UnitInput = z.infer<typeof unitSchema>;

export const tenantSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters.")
    .max(100, "Full name must be 100 characters or fewer."),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Enter a valid email address.")
    .max(150, "Email must be 150 characters or fewer."),
  phone: z
    .string()
    .trim()
    .min(7, "Enter a valid phone number.")
    .max(30, "Phone number must be 30 characters or fewer."),
  idNumber: optionalText(50),
});

export type TenantInput = z.infer<typeof tenantSchema>;

export const leaseSchema = z
  .object({
    unitId: z.string().min(1, "Select a unit."),
    tenantId: z.string().min(1, "Select a tenant."),
    startDate: dateString("Select a valid start date."),
    endDate: dateString("Select a valid end date."),
    depositAmount: z.coerce
      .number({ invalid_type_error: "Enter a valid deposit amount." })
      .min(0, "Deposit cannot be negative.")
      .max(1_000_000, "Deposit amount is too large."),
    depositReceivedAmount: z.coerce
      .number({ invalid_type_error: "Enter a valid amount received." })
      .min(0, "Received deposit cannot be negative.")
      .max(1_000_000, "Received amount is too large."),
    depositReceivedDate: dateString("Select a valid receipt date."),
    depositMethod: z.enum(PAYMENT_METHODS, {
      errorMap: () => ({ message: "Select a valid payment method." }),
    }),
    depositReference: optionalText(100),
  })
  .refine(
    (data) =>
      new Date(`${data.endDate}T12:00:00.000Z`).getTime() >
      new Date(`${data.startDate}T12:00:00.000Z`).getTime(),
    { message: "End date must be after the start date.", path: ["endDate"] },
  )
  .refine((data) => data.depositReceivedAmount <= data.depositAmount, {
    message: "Received deposit cannot exceed the agreed deposit.",
    path: ["depositReceivedAmount"],
  });

export type LeaseInput = z.infer<typeof leaseSchema>;

export const paymentSchema = z.object({
  leaseId: z.string().min(1, "Select a lease."),
  amount: z.coerce
    .number({ invalid_type_error: "Enter a valid amount." })
    .positive("Amount must be greater than zero.")
    .max(1_000_000, "Amount is too large."),
  paymentDate: dateString("Select a valid payment date."),
  monthFor: z
    .string()
    .refine((value) => parseMonthKey(value) !== null, "Select a valid month."),
  method: z.enum(PAYMENT_METHODS, {
    errorMap: () => ({ message: "Select a payment method." }),
  }),
  reference: optionalText(100),
});

export type PaymentInput = z.infer<typeof paymentSchema>;

export const depositReceiptSchema = z.object({
  leaseId: z.string().min(1, "Missing lease reference."),
  amount: z.coerce
    .number({ invalid_type_error: "Enter a valid amount." })
    .positive("Amount must be greater than zero.")
    .max(1_000_000, "Amount is too large."),
  transactionDate: dateString("Select a valid receipt date."),
  method: z.enum(PAYMENT_METHODS, {
    errorMap: () => ({ message: "Select a valid payment method." }),
  }),
  reference: optionalText(100),
});

export const leaseTerminationSchema = z.object({
  id: z.string().min(1, "Missing lease reference."),
  refundAmount: z.coerce
    .number({ invalid_type_error: "Enter a valid refund amount." })
    .min(0, "Refund cannot be negative.")
    .max(1_000_000, "Refund amount is too large."),
  transactionDate: dateString("Select a valid settlement date."),
  method: z.enum(PAYMENT_METHODS, {
    errorMap: () => ({ message: "Select a valid refund method." }),
  }),
  reference: optionalText(100),
  reason: optionalText(500),
});

export const expenseSchema = z.object({
  propertyId: z.string().min(1, "Select a property."),
  amount: z.coerce
    .number({ invalid_type_error: "Enter a valid amount." })
    .positive("Amount must be greater than zero.")
    .max(1_000_000, "Amount is too large."),
  expenseDate: dateString("Select a valid expense date."),
  monthFor: z
    .string()
    .refine((value) => parseMonthKey(value) !== null, "Select a valid month."),
  description: optionalText(300),
});

export type ExpenseInput = z.infer<typeof expenseSchema>;

export const unitStatusSchema = z.enum(UNIT_STATUSES, {
  errorMap: () => ({ message: "Select a valid status." }),
});

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Enter a valid email address.")
    .max(150, "Email must be 150 characters or fewer."),
  password: z
    .string()
    .min(1, "Enter your password.")
    .max(200, "Password must be 200 characters or fewer."),
  next: z.string().optional(),
});

export type LoginInput = z.infer<typeof loginSchema>;

export const ownerRegistrationSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Your name must be at least 2 characters.")
    .max(100, "Your name must be 100 characters or fewer."),
  businessName: z
    .string()
    .trim()
    .min(2, "Enter your rental business or portfolio name.")
    .max(120, "Business name must be 120 characters or fewer."),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Enter a valid email address.")
    .max(150, "Email must be 150 characters or fewer."),
  password: z
    .string()
    .min(12, "Password must be at least 12 characters.")
    .max(200, "Password must be 200 characters or fewer."),
  confirmPassword: z.string().min(1, "Confirm your password."),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords do not match.",
  path: ["confirmPassword"],
});

export type OwnerRegistrationInput = z.infer<typeof ownerRegistrationSchema>;

export const credentialsSchema = loginSchema.pick({ email: true, password: true });

export type CredentialsInput = z.infer<typeof credentialsSchema>;

const newPasswordFields = {
  newPassword: z
    .string()
    .min(12, "Password must be at least 12 characters.")
    .max(200, "Password must be 200 characters or fewer."),
  confirmPassword: z.string().min(1, "Confirm your new password."),
};

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password."),
    ...newPasswordFields,
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    message: "Choose a password different from your current one.",
    path: ["newPassword"],
  });

export const resetPasswordSchema = z
  .object({
    token: z.string().length(43, "This reset link is invalid or incomplete."),
    ...newPasswordFields,
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });
