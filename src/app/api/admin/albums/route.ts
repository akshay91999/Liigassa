import { Album } from "@/models/Content";
import { albumSchema } from "@/lib/validation/content";
import { adminCollection } from "@/lib/crud";
import { albumBeforeSave } from "@/lib/content-hooks";

export const runtime = "nodejs";
const c = adminCollection({ model: Album, schema: albumSchema, name: "album", beforeSave: albumBeforeSave });
export const GET = c.list;
export const POST = c.create;
