import { Sponsor } from "@/models/Content";
import { sponsorSchema } from "@/lib/validation/content";
import { adminCollection } from "@/lib/crud";

export const runtime = "nodejs";
const c = adminCollection({ model: Sponsor, schema: sponsorSchema, name: "sponsor", sort: { order: 1, name: 1 } });
export const GET = c.list;
export const POST = c.create;
