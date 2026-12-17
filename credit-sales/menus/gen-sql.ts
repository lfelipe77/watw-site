// Gera o seed de menu_templates a partir de menus.ts. Uso: bun run gen-sql.ts > menus-seed.sql
import { MENUS, renderMenu, type MenuId } from "./menus";
const q = (s: string) => "$m$" + s + "$m$";
const rows = (Object.keys(MENUS) as MenuId[]).map((id) =>
  `(${q(id)}, ${q(renderMenu(id, { fmt: false, dia: "{dia}" }))}, ${q(renderMenu(id, { fmt: true, dia: "{dia}" }))})`);
console.log("insert into menu_templates (id, text_plain, text_fmt) values\n" + rows.join(",\n") +
  "\non conflict (id) do update set text_plain = excluded.text_plain, text_fmt = excluded.text_fmt;");
