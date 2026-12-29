import { z } from "zod";

const strongPassword = z
  .string()
  .min(12, "Use at least 12 characters.")
  .max(72, "Use no more than 72 characters.")
  .regex(/[a-z]/, "Add a lowercase letter.")
  .regex(/[A-Z]/, "Add an uppercase letter.")
  .regex(/[0-9]/, "Add a number.")
  .regex(/[^A-Za-z0-9]/, "Add a symbol.");

export const createAdminSchema = z
  .object({
    email: z.email().transform((value) => value.trim().toLowerCase()),
    displayName: z.string().trim().min(2).max(100),
    temporaryPassword: strongPassword,
    roleCode: z.enum([
      "super_admin",
      "business_admin",
      "operations_staff",
      "restaurant_kitchen",
      "restaurant_cashier",
      "restaurant_waiter",
      "content_editor",
      "viewer",
    ]),
    businessCode: z.enum(["restaurant", "villa", "cosmetics"]).nullable(),
  })
  .superRefine((value, context) => {
    if (value.roleCode.startsWith("restaurant_") && value.businessCode !== "restaurant")
      context.addIssue({
        code: "custom",
        path: ["businessCode"],
        message: "This role belongs to Food Hut.",
      });
    if (value.roleCode === "super_admin" && value.businessCode !== null) {
      context.addIssue({
        code: "custom",
        path: ["businessCode"],
        message: "Super administrators are global.",
      });
    }
    if (value.roleCode !== "super_admin" && value.businessCode === null) {
      context.addIssue({
        code: "custom",
        path: ["businessCode"],
        message: "Choose the administrator's business.",
      });
    }
  });
