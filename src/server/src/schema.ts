import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const profile = sqliteTable("profile", {
  id: integer("id").primaryKey(),
  childName: text("child_name").notNull().default(""),
  childAge: text("child_age").notNull().default(""),
  learnerName: text("learner_name").notNull().default(""),
  onboarded: integer("onboarded").notNull().default(0),
});

export const questions = sqliteTable("questions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  text: text("text").notNull(),
  category: text("category").notNull().default("自然"),
  status: text("status", { enum: ["todo", "doing", "done"] }).notNull().default("todo"),
  answer: text("answer").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const plans = sqliteTable("plans", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  date: text("date").notNull().default(""),
  theme: text("theme").notNull().default(""),
  materials: text("materials").notNull().default(""),
  steps: text("steps").notNull().default(""),
  minutes: integer("minutes").notNull().default(60),
  done: integer("done").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const works = sqliteTable("works", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  kind: text("kind").notNull().default("手工"),
  note: text("note").notNull().default(""),
  stars: integer("stars").notNull().default(5),
  color: text("color").notNull().default("#f97316"),
  date: text("date").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const wrongItems = sqliteTable("wrong_items", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  qid: text("qid").notNull().unique(),
  picked: integer("picked").notNull().default(-1),
  times: integer("times").notNull().default(1),
  mastered: integer("mastered").notNull().default(0),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const quizRuns = sqliteTable("quiz_runs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  score: integer("score").notNull(),
  total: integer("total").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});
