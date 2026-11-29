import { News } from "@/models/Content";
import { newsSchema } from "@/lib/validation/content";
import { adminCollection } from "@/lib/crud";
import { newsBeforeSave } from "@/lib/content-hooks";

export const runtime = "nodejs";
const c = adminCollection({ model: News, schema: newsSchema, name: "news", beforeSave: newsBeforeSave });
export const GET = c.list;
export const POST = c.create;
