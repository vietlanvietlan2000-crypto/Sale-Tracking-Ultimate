import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { LANG_COOKIE, makeI18n } from "./i18n";

export const getI18n = cache(async () => makeI18n((await cookies()).get(LANG_COOKIE)?.value === "en" ? "en" : "vi"));
