import { Album } from "@/models/Content";
import { albumSchema } from "@/lib/validation/content";
import { adminCollection } from "@/lib/crud";
import { albumBeforeSave } from "@/lib/content-hooks";

export const runtime = "nodejs";
const c = adminCollection({ model: Album, schema: albumSchema, name: "album", beforeSave: albumBeforeSave });
export const PATCH = c.update;
export const DELETE = c.remove;
