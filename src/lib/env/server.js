import "server-only";
import { z } from "zod";

// Read Worker runtime secrets when a request needs them. A missing binding must
// remain catchable by the handler instead of crashing route-module loading.
export const serverEnv = {
  get SUPABASE_SECRET_KEY() {
    return z.string().startsWith("sb_secret_").parse(process.env.SUPABASE_SECRET_KEY);
  },
  get TURNSTILE_SECRET_KEY() {
    return z.string().optional().parse(process.env.TURNSTILE_SECRET_KEY);
  },
};
