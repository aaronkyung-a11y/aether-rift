import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

// Both combatants share a row so that joining, applying damage and finishing
// a match can each be done with one conditional write on the D1 primary.
export const duels = sqliteTable("duels", {
  code: text("code").primaryKey(),
  map: integer("map").notNull(),
  startAt: integer("startAt"),
  expiresAt: integer("expiresAt").notNull(),
  leftBy: integer("leftBy"),
  pilot0: integer("pilot0").notNull(),
  pilot1: integer("pilot1"),
  auth0: text("auth0").notNull(),
  auth1: text("auth1"),
  seen0: integer("seen0").notNull(),
  seen1: integer("seen1"),
  seq0: integer("seq0").notNull().default(0),
  seq1: integer("seq1").notNull().default(0),
  hp0: integer("hp0").notNull(),
  hp1: integer("hp1"),
  bank0: integer("bank0").notNull(),
  bank1: integer("bank1"),
  pose0: text("pose0"),
  pose1: text("pose1"),
  signal0: text("signal0"),
  signal1: text("signal1"),
}, (t) => [
  index("duels_expiry").on(t.expiresAt),
]);
