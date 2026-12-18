import { defineAction, z, type ActionsModule } from "@hatch/space-sdk";
import { asc, desc, eq } from "drizzle-orm";
import * as schema from "./schema";

const ok = z.object({ ok: z.literal(true) });
type Ok = z.infer<typeof ok>;

const stateResponse = z.object({
  profile: z.object({ childName: z.string(), childAge: z.string(), learnerName: z.string(), onboarded: z.boolean() }),
  questions: z.array(z.object({ id: z.number(), text: z.string(), category: z.string(), status: z.enum(["todo", "doing", "done"]), answer: z.string(), createdAt: z.string() })),
  plans: z.array(z.object({ id: z.number(), title: z.string(), date: z.string(), theme: z.string(), materials: z.string(), steps: z.string(), minutes: z.number(), done: z.boolean() })),
  works: z.array(z.object({ id: z.number(), title: z.string(), kind: z.string(), note: z.string(), stars: z.number(), color: z.string(), date: z.string() })),
  wrong: z.array(z.object({ id: z.number(), qid: z.string(), picked: z.number(), times: z.number(), mastered: z.boolean() })),
  runs: z.array(z.object({ id: z.number(), score: z.number(), total: z.number(), createdAt: z.string() })),
});

export const Actions = {
  getState: defineAction({
    description: "读取资料、疑问、计划、作品、错题与测验记录。",
    request: z.object({}),
    response: stateResponse,
    async handler(ctx): Promise<z.infer<typeof stateResponse>> {
      const db = ctx.db<typeof schema>();
      const [p] = await db.select().from(schema.profile).where(eq(schema.profile.id, 1));
      const qs = await db.select().from(schema.questions).orderBy(desc(schema.questions.id));
      const ps = await db.select().from(schema.plans).orderBy(asc(schema.plans.date), desc(schema.plans.id));
      const ws = await db.select().from(schema.works).orderBy(desc(schema.works.id));
      const wr = await db.select().from(schema.wrongItems).orderBy(desc(schema.wrongItems.updatedAt));
      const runs = await db.select().from(schema.quizRuns).orderBy(desc(schema.quizRuns.id)).limit(20);
      return {
        profile: { childName: p?.childName ?? "", childAge: p?.childAge ?? "", learnerName: p?.learnerName ?? "", onboarded: (p?.onboarded ?? 0) === 1 },
        questions: qs.map((q) => ({ id: q.id, text: q.text, category: q.category, status: q.status, answer: q.answer, createdAt: q.createdAt.toISOString() })),
        plans: ps.map((x) => ({ id: x.id, title: x.title, date: x.date, theme: x.theme, materials: x.materials, steps: x.steps, minutes: x.minutes, done: x.done === 1 })),
        works: ws.map((x) => ({ id: x.id, title: x.title, kind: x.kind, note: x.note, stars: x.stars, color: x.color, date: x.date })),
        wrong: wr.map((x) => ({ id: x.id, qid: x.qid, picked: x.picked, times: x.times, mastered: x.mastered === 1 })),
        runs: runs.map((x) => ({ id: x.id, score: x.score, total: x.total, createdAt: x.createdAt.toISOString() })),
      };
    },
  }),

  saveProfile: defineAction({
    description: "保存孩子与学习者资料并完成首次引导。",
    request: z.object({ childName: z.string().trim().max(30), childAge: z.string().trim().max(20), learnerName: z.string().trim().max(30) }),
    response: ok,
    async handler(ctx, args): Promise<Ok> {
      const db = ctx.db<typeof schema>();
      await db.insert(schema.profile).values({ id: 1, ...args, onboarded: 1 })
        .onConflictDoUpdate({ target: schema.profile.id, set: { ...args, onboarded: 1 } });
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  addQuestion: defineAction({
    description: "记录一个孩子的小疑问。",
    request: z.object({ text: z.string().trim().min(1, "先写下疑问").max(200), category: z.string().trim().max(20) }),
    response: ok,
    async handler(ctx, args): Promise<Ok> {
      await ctx.db<typeof schema>().insert(schema.questions).values(args);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  updateQuestion: defineAction({
    description: "更新疑问状态与探究发现。",
    request: z.object({ id: z.number().int(), status: z.enum(["todo", "doing", "done"]), answer: z.string().trim().max(1000) }),
    response: ok,
    async handler(ctx, args): Promise<Ok> {
      await ctx.db<typeof schema>().update(schema.questions).set({ status: args.status, answer: args.answer }).where(eq(schema.questions.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  deleteQuestion: defineAction({
    description: "删除一条疑问。",
    request: z.object({ id: z.number().int() }),
    response: ok,
    async handler(ctx, args): Promise<Ok> {
      await ctx.db<typeof schema>().delete(schema.questions).where(eq(schema.questions.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  addPlan: defineAction({
    description: "新增周末探究游戏计划。",
    request: z.object({
      title: z.string().trim().min(1, "先给计划起个名字").max(80),
      date: z.string().max(20), theme: z.string().trim().max(40),
      materials: z.string().trim().max(500), steps: z.string().trim().max(1500),
      minutes: z.number().int().min(10).max(600),
    }),
    response: ok,
    async handler(ctx, args): Promise<Ok> {
      await ctx.db<typeof schema>().insert(schema.plans).values(args);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  togglePlan: defineAction({
    description: "标记探究计划完成或未完成。",
    request: z.object({ id: z.number().int(), done: z.boolean() }),
    response: ok,
    async handler(ctx, args): Promise<Ok> {
      await ctx.db<typeof schema>().update(schema.plans).set({ done: args.done ? 1 : 0 }).where(eq(schema.plans.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  deletePlan: defineAction({
    description: "删除一个探究计划。",
    request: z.object({ id: z.number().int() }),
    response: ok,
    async handler(ctx, args): Promise<Ok> {
      await ctx.db<typeof schema>().delete(schema.plans).where(eq(schema.plans.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  addWork: defineAction({
    description: "收藏一件探究过程作品。",
    request: z.object({
      title: z.string().trim().min(1, "先给作品起个名字").max(80),
      kind: z.string().trim().max(20), note: z.string().trim().max(1000),
      stars: z.number().int().min(1).max(5), color: z.string().max(20), date: z.string().max(20),
    }),
    response: ok,
    async handler(ctx, args): Promise<Ok> {
      await ctx.db<typeof schema>().insert(schema.works).values(args);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  deleteWork: defineAction({
    description: "删除一件收藏作品。",
    request: z.object({ id: z.number().int() }),
    response: ok,
    async handler(ctx, args): Promise<Ok> {
      await ctx.db<typeof schema>().delete(schema.works).where(eq(schema.works.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  recordQuiz: defineAction({
    description: "提交测验结果，错题自动进入错题本。",
    request: z.object({
      score: z.number().int().min(0), total: z.number().int().min(1),
      wrong: z.array(z.object({ qid: z.string().max(40), picked: z.number().int().min(-1).max(10) })).max(50),
      correctQids: z.array(z.string().max(40)).max(50),
    }),
    response: ok,
    async handler(ctx, args): Promise<Ok> {
      const db = ctx.db<typeof schema>();
      await db.insert(schema.quizRuns).values({ score: args.score, total: args.total });
      for (const w of args.wrong) {
        const [exist] = await db.select().from(schema.wrongItems).where(eq(schema.wrongItems.qid, w.qid));
        if (exist) {
          await db.update(schema.wrongItems).set({ picked: w.picked, times: exist.times + 1, mastered: 0, updatedAt: new Date() }).where(eq(schema.wrongItems.id, exist.id));
        } else {
          await db.insert(schema.wrongItems).values({ qid: w.qid, picked: w.picked });
        }
      }
      for (const qid of args.correctQids) {
        await db.update(schema.wrongItems).set({ mastered: 1, updatedAt: new Date() }).where(eq(schema.wrongItems.qid, qid));
      }
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  toggleMastered: defineAction({
    description: "标记错题已掌握或未掌握。",
    request: z.object({ id: z.number().int(), mastered: z.boolean() }),
    response: ok,
    async handler(ctx, args): Promise<Ok> {
      await ctx.db<typeof schema>().update(schema.wrongItems).set({ mastered: args.mastered ? 1 : 0 }).where(eq(schema.wrongItems.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  deleteWrong: defineAction({
    description: "从错题本移除一题。",
    request: z.object({ id: z.number().int() }),
    response: ok,
    async handler(ctx, args): Promise<Ok> {
      await ctx.db<typeof schema>().delete(schema.wrongItems).where(eq(schema.wrongItems.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  loadExamples: defineAction({
    description: "载入一组通用示例数据，可随时清空。",
    request: z.object({}),
    response: ok,
    async handler(ctx): Promise<Ok> {
      const db = ctx.db<typeof schema>();
      await db.insert(schema.questions).values([
        { text: "为什么月亮有时候圆、有时候弯？", category: "自然", status: "doing", answer: "正在用手电筒和乒乓球模拟月相。" },
        { text: "蚂蚁搬食物时怎么知道回家的路？", category: "动物", status: "todo", answer: "" },
        { text: "冰块放进水里为什么会浮起来？", category: "科学实验", status: "done", answer: "冰比水轻，密度更小，所以浮在水面。" },
      ]);
      await db.insert(schema.plans).values([
        { title: "阳台影子追踪", date: "", theme: "光与影", materials: "粉笔、卷尺、玩具小熊", steps: "1. 上午在阳台标出小熊的影子\n2. 中午和傍晚再标一次\n3. 比较影子长短和方向", minutes: 45 },
        { title: "纸桥承重挑战", date: "", theme: "工程搭建", materials: "A4纸、胶带、硬币", steps: "1. 用纸搭一座桥\n2. 一枚枚放硬币\n3. 改结构再试一次", minutes: 60 },
      ]);
      await db.insert(schema.works).values([
        { title: "我的月相观察册", kind: "观察记录", note: "连续画了七天的月亮，发现它慢慢变圆。", stars: 5, color: "#7c3aed", date: "" },
        { title: "会浮的冰山模型", kind: "手工", note: "用泡沫和颜料做的冰山，水下部分比想象中大。", stars: 4, color: "#0284c7", date: "" },
      ]);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  clearAll: defineAction({
    description: "清空全部疑问、计划、作品、错题与测验记录（保留资料）。",
    request: z.object({}),
    response: ok,
    async handler(ctx): Promise<Ok> {
      const db = ctx.db<typeof schema>();
      await db.batch([
        db.delete(schema.questions),
        db.delete(schema.plans),
        db.delete(schema.works),
        db.delete(schema.wrongItems),
        db.delete(schema.quizRuns),
      ]);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),
} satisfies ActionsModule;
