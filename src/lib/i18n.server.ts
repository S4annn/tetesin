import "server-only";
import { cookies } from "next/headers";
import { LANG_COOKIE, makeT, toLang } from "./i18n";

export async function getLang() {
  const store = await cookies();
  return toLang(store.get(LANG_COOKIE)?.value);
}

export async function getT() {
  const lang = await getLang();
  return { lang, t: makeT(lang) };
}
