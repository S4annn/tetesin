// Bahasa tampilan. Indonesia bawaan; pilihan pengguna disimpan di cookie supaya server ikut merender bahasa yang sama.
export type Lang = "id" | "en";
export const LANG_COOKIE = "lang";
export const LANGS: Lang[] = ["id", "en"];

export const toLang = (v?: string | null): Lang => (v === "en" ? "en" : "id");

// t("teks Indonesia", "English text"): teks diletakkan berdampingan supaya mudah dicek dan tidak ada kunci yang hilang.
export type T = <V>(id: V, en: V) => V;
export const makeT = (lang: Lang): T => (id, en) => (lang === "en" ? en : id);

export const htmlLang = (lang: Lang) => (lang === "en" ? "en" : "id");
