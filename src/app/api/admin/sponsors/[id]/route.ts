import { Sponsor } from "@/models/Content";
import { sponsorSchema } from "@/lib/validation/content";
import { adminCollection } from "@/lib/crud";

export const runtime = "nodejs";
const c = adminCollection({ model: Sponsor, schema: sponsorSchema, name: "sponsor" });
export const PATCH = c.update;
export const DELETE = c.remove;
