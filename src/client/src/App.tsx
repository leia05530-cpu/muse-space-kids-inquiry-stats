import { useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim } from "@hatch/space-sdk/client";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api, type ApiResponse } from "./api";

const FIELDS = actionFields<typeof Actions>();

type State = ApiResponse<typeof api, "getState">;
type Tab = "home" | "questions" | "plans" | "works" | "stats";
type StatsTab = "concepts" | "formulas" | "quiz" | "wrong";

const CATS = ["自然", "动物", "科学实验", "身体", "宇宙", "生活", "其他"];
const STATUS: Record<string, { label: string; color: string }> = {
  todo: { label: "待探究", color: "#f59e0b" },
  doing: { label: "探究中", color: "#0284c7" },
  done: { label: "已解答", color: "#16a34a" },
};
const WORK_KINDS = ["手工", "绘画", "观察记录", "搭建", "实验报告", "故事", "其他"];
const WORK_COLORS = ["#f97316", "#0284c7", "#16a34a", "#7c3aed", "#db2777", "#ca8a04"];

const CONCEPTS = [
  { term: "原假设 H₀", en: "Null Hypothesis", def: "默认「没有差异 / 没有效应」的假设。检定的出发点是先假定它成立，再看数据是否足以推翻它。", tip: "记住：我们从不「证明」H₀，只能「拒绝」或「未能拒绝」。" },
  { term: "备择假设 H₁", en: "Alternative Hypothesis", def: "与原假设对立的主张，如「两组均值不同」。双侧检定写 ≠，单侧检定写 > 或 <。", tip: "方向必须在看数据之前定好，事后改方向会 inflate 一类错误。" },
  { term: "p 值", en: "p-value", def: "在 H₀ 成立的前提下，得到当前或更极端结果的概率。p 越小，数据与 H₀ 越不相容。", tip: "p 不是「H₀ 为真的概率」，这是最常见的误读。" },
  { term: "显著性水平 α", en: "Significance Level", def: "事先设定的拒绝门槛，常用 0.05。p < α 时拒绝 H₀。它等于一类错误率的上限。", tip: "α 是研究者定的规矩，不是数据算出来的。" },
  { term: "一类错误", en: "Type I Error", def: "H₀ 其实为真，却拒绝了它——「误报」。概率记为 α。", tip: "好比没着火却拉响火警。" },
  { term: "二类错误", en: "Type II Error", def: "H₀ 其实为假，却没能拒绝它——「漏报」。概率记为 β，检定力 = 1 − β。", tip: "样本越大、效应越大，β 越小。" },
  { term: "检定力 (Power)", en: "Statistical Power", def: "当真实效应存在时，正确拒绝 H₀ 的概率，即 1 − β。常用目标 0.8。", tip: "设计实验时先做检定力分析，决定样本量。" },
  { term: "置信区间", en: "Confidence Interval", def: "以样本估计出的参数范围，如 95% CI。重复抽样时约 95% 的区间会覆盖真值。", tip: "CI 不含 0（差异类）通常对应 p < 0.05。" },
  { term: "效应量", en: "Effect Size", def: "效应的大小本身，如 Cohen's d、相关系数 r。显著 ≠ 重要，样本够大时微小差异也能显著。", tip: "报告结果时 p 值和效应量要一起给。" },
  { term: "t 检定 vs 卡方检定", en: "t-test vs Chi-square", def: "t 检定比较均值（连续变量）；卡方检定比较类别比例 / 独立性（分类变量）。", tip: "先看变量类型，再选检定方法。" },
];

const FORMULAS = [
  { name: "单样本 z 统计量", formula: "z = (x̄ − μ₀) / (σ / √n)", note: "σ 已知时用；σ 未知改用 t，自由度 n−1。" },
  { name: "双样本 t（等方差）", formula: "t = (x̄₁ − x̄₂) / √(sₚ²(1/n₁ + 1/n₂))", note: "sₚ² 为合并方差；方差不等用 Welch t。" },
  { name: "配对 t", formula: "t = d̄ / (s_d / √n)", note: "先算每对差值 d，再对差值做单样本 t。" },
  { name: "卡方统计量", formula: "χ² = Σ (O − E)² / E", note: "O 观察频数，E 期望频数；期望频数宜 ≥ 5。" },
  { name: "均值置信区间", formula: "x̄ ± t* · (s / √n)", note: "t* 由置信水平与自由度决定，95% 约为 2。" },
  { name: "Cohen's d", formula: "d = (x̄₁ − x̄₂) / sₚ", note: "0.2 小、0.5 中、0.8 大（经验参考）。" },
  { name: "标准误", formula: "SE = s / √n", note: "样本均值的抽样波动；n 变 4 倍，SE 减半。" },
  { name: "ANOVA F 统计量", formula: "F = 组间均方 / 组内均方", note: "三组及以上均值比较；显著后再做事后比较。" },
];

const QUIZ = [
  { id: "q1", topic: "p 值", q: "p = 0.03 的正确解释是？", options: ["原假设为真的概率是 3%", "若原假设成立，出现当前或更极端结果的概率是 3%", "备择假设为真的概率是 97%", "结果有 3% 的可能是巧合造成的错误"], answer: 1, why: "p 值是在 H₀ 成立条件下算的尾部概率，不是 H₀ 为真的概率。" },
  { id: "q2", topic: "错误类型", q: "新药其实无效，试验却得出「显著有效」，这是？", options: ["二类错误", "一类错误", "抽样误差为零", "检定力不足"], answer: 1, why: "H₀（无效）为真却被拒绝，是「误报」即一类错误，概率为 α。" },
  { id: "q3", topic: "错误类型", q: "想降低二类错误（漏报），最直接的方法是？", options: ["减小 α", "增大样本量", "改用单侧检定事后调整", "删掉极端值"], answer: 1, why: "样本越大标准误越小，检定力越高，β 越小。减小 α 反而增大 β。" },
  { id: "q4", topic: "方法选择", q: "比较男生与女生的平均身高，应选？", options: ["卡方检定", "双样本 t 检定", "配对 t 检定", "相关分析"], answer: 1, why: "两独立组、连续变量比较均值，用双样本 t 检定。" },
  { id: "q5", topic: "方法选择", q: "检验「吸烟与否」与「患病与否」是否独立，应选？", options: ["t 检定", "ANOVA", "卡方独立性检定", "z 检定"], answer: 2, why: "两个分类变量的独立性用卡方检定。" },
  { id: "q6", topic: "方法选择", q: "同一批学生培训前后的成绩比较，应选？", options: ["双样本 t 检定", "配对 t 检定", "卡方检定", "单样本 z 检定"], answer: 1, why: "同一对象前后测量是配对数据，用配对 t 检定。" },
  { id: "q7", topic: "显著性", q: "α = 0.05、p = 0.20 时，结论是？", options: ["接受原假设，证明无差异", "拒绝原假设", "未能拒绝原假设", "原假设为真的概率 20%"], answer: 2, why: "只能说证据不足、未能拒绝 H₀，不能说「证明无差异」。" },
  { id: "q8", topic: "置信区间", q: "两组差异的 95% CI 为 [0.2, 1.8]，说明？", options: ["差异不显著", "差异显著（区间不含 0）", "p 值一定大于 0.05", "效应量为 1.0"], answer: 1, why: "差异的 CI 不含 0，通常对应双侧 p < 0.05。" },
  { id: "q9", topic: "效应量", q: "样本极大时 p < 0.001，但 Cohen's d = 0.05，说明？", options: ["效应非常重要", "统计显著但实际效应很小", "一类错误发生了", "检定方法选错了"], answer: 1, why: "显著性受样本量影响；d=0.05 是很小的效应，要区分统计与实际意义。" },
  { id: "q10", topic: "检定力", q: "检定力 (Power) 的定义是？", options: ["1 − α", "H₀ 为假时正确拒绝它的概率", "p 值小于 α 的概率上限", "置信区间的宽度"], answer: 1, why: "Power = 1 − β，即真实效应存在时检出它的概率。" },
  { id: "q11", topic: "方法选择", q: "比较四种教学法的平均成绩，应先用？", options: ["两两 t 检定共 6 次", "单因素 ANOVA", "卡方检定", "配对 t 检定"], answer: 1, why: "多组均值先用 ANOVA，避免多次 t 检定累积一类错误。" },
  { id: "q12", topic: "标准误", q: "样本量从 100 增到 400，标准误变为原来的？", options: ["1/4", "1/2", "不变", "2 倍"], answer: 1, why: "SE = s/√n，n 变 4 倍，SE 减半。" },
];

export function App() {
  const qc = useQueryClient();
  const state = useQuery({ queryKey: ["state"], queryFn: () => api.getState({}) });
  const [tab, setTab] = useState<Tab>("home");
  const [statsTab, setStatsTab] = useState<StatsTab>("concepts");
  const [notice, setNotice] = useState("");
  const invalidate = () => qc.invalidateQueries({ queryKey: ["state"] });
  const mut = <T,>(fn: (v: T) => Promise<unknown>, msg: string) =>
    // eslint-disable-next-line react-hooks/rules-of-hooks
    useMutation({ mutationFn: fn, onSuccess: () => { setNotice(msg); invalidate(); }, onError: (e) => setNotice(`没成功：${e instanceof Error ? e.message : "请重试"}`) });

  const saveProfile = mut((v: { childName: string; childAge: string; learnerName: string }) => api.saveProfile(v), "资料已保存");
  const addQuestion = mut((v: { text: string; category: string }) => api.addQuestion(v), "疑问已记到墙上");
  const updateQuestion = mut((v: { id: number; status: "todo" | "doing" | "done"; answer: string }) => api.updateQuestion(v), "已更新");
  const deleteQuestion = mut((id: number) => api.deleteQuestion({ id }), "已删除");
  const addPlan = mut((v: { title: string; date: string; theme: string; materials: string; steps: string; minutes: number }) => api.addPlan(v), "计划已加入");
  const togglePlan = mut((v: { id: number; done: boolean }) => api.togglePlan(v), "已更新");
  const deletePlan = mut((id: number) => api.deletePlan({ id }), "已删除");
  const addWork = mut((v: { title: string; kind: string; note: string; stars: number; color: string; date: string }) => api.addWork(v), "作品已收藏");
  const deleteWork = mut((id: number) => api.deleteWork({ id }), "已删除");
  const recordQuiz = mut((v: { score: number; total: number; wrong: { qid: string; picked: number }[]; correctQids: string[] }) => api.recordQuiz(v), "成绩已记录，错题进了错题本");
  const toggleMastered = mut((v: { id: number; mastered: boolean }) => api.toggleMastered(v), "已更新");
  const deleteWrong = mut((id: number) => api.deleteWrong({ id }), "已移除");
  const loadExamples = mut(() => api.loadExamples({}), "示例已载入，可在首页底部清空");
  const clearAll = mut(() => api.clearAll({}), "已全部清空");

  const d = state.data;
  const unmastered = d?.wrong.filter((w) => !w.mastered).length ?? 0;

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      <main className="mx-auto max-w-3xl px-4 pb-44 pt-4">
        {state.isPending && <p className="py-16 text-center text-[var(--dim)]">打开探究笔记本…</p>}
        {state.error && <p className="py-16 text-center">加载失败，请下拉重试。</p>}
        {d && !d.profile.onboarded && (
          <Onboarding onSave={(v) => saveProfile.mutate(v)} onExamples={() => { saveProfile.mutate({ childName: "", childAge: "", learnerName: "" }); loadExamples.mutate(undefined as never); }} />
        )}
        {d && d.profile.onboarded && (
          <>
            {tab === "home" && <Home d={d} go={(t, s) => { setTab(t); if (s) setStatsTab(s); }} onSaveProfile={(v) => saveProfile.mutate(v)} onExamples={() => loadExamples.mutate(undefined as never)} onClear={() => clearAll.mutate(undefined as never)} />}
            {tab === "questions" && <Questions d={d} onAdd={(v) => addQuestion.mutate(v)} onUpdate={(v) => updateQuestion.mutate(v)} onDelete={(id) => deleteQuestion.mutate(id)} />}
            {tab === "plans" && <Plans d={d} onAdd={(v) => addPlan.mutate(v)} onToggle={(v) => togglePlan.mutate(v)} onDelete={(id) => deletePlan.mutate(id)} />}
            {tab === "works" && <Works d={d} onAdd={(v) => addWork.mutate(v)} onDelete={(id) => deleteWork.mutate(id)} />}
            {tab === "stats" && <Stats d={d} sub={statsTab} setSub={setStatsTab} onRecord={(v) => recordQuiz.mutate(v)} onMastered={(v) => toggleMastered.mutate(v)} onDeleteWrong={(id) => deleteWrong.mutate(id)} />}
          </>
        )}
        {notice && <p role="status" className="fixed inset-x-4 bottom-24 z-20 mx-auto max-w-md rounded-full bg-[#292524] px-4 py-2 text-center text-sm text-white shadow-lg">{notice}</p>}
      </main>
      {d?.profile.onboarded && (
        <nav aria-label="主导航" className="fixed inset-x-0 bottom-0 z-10 border-t border-[var(--border)] bg-[var(--surface)] pb-safe">
          <div className="mx-auto grid max-w-3xl grid-cols-5">
            {([["home", "首页", "⌂"], ["questions", "疑问墙", "?"], ["plans", "周末计划", "▦"], ["works", "作品集", "★"], ["stats", "统计学习", "Σ"]] as [Tab, string, string][]).map(([t, label, icon]) => (
              <button key={t} type="button" aria-label={label} aria-current={tab === t} onClick={() => setTab(t)}
                className={`relative flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs ${tab === t ? "font-bold text-[#ea580c]" : "text-[var(--dim)]"}`}>
                <span className="text-lg leading-none">{icon}</span>{label}
                {t === "stats" && unmastered > 0 && <span className="absolute right-3 top-1.5 rounded-full bg-[#dc2626] px-1.5 text-[10px] font-bold text-white">{unmastered}</span>}
              </button>
            ))}
          </div>
        </nav>
      )}
    </div>
  );
}

const inputCls = "w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-base outline-none focus:border-[#f97316]";
const btnCls = "rounded-full bg-[#f97316] px-5 py-2.5 font-bold text-white disabled:opacity-50";
const cardCls = "rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm";

function Onboarding({ onSave, onExamples }: { onSave: (v: { childName: string; childAge: string; learnerName: string }) => void; onExamples: () => void }) {
  const [childName, setChildName] = useState("");
  const [childAge, setChildAge] = useState("");
  const [learnerName, setLearnerName] = useState("");
  return (
    <section className="pt-8">
      <div className="rounded-[2rem] bg-gradient-to-br from-[#f97316] to-[#db2777] p-6 text-white">
        <p className="text-4xl" aria-hidden>🔭</p>
        <h1 className="mt-2 text-2xl font-black">小小探究家 × 统计实验室</h1>
        <p className="mt-2 text-sm opacity-90">记下孩子的小疑问，排周末探究游戏，收藏过程作品；另一边用概念卡、公式和测验攻克统计检定。</p>
      </div>
      <form className={`${cardCls} mt-4 space-y-3`} onSubmit={(e: FormEvent) => { e.preventDefault(); onSave({ childName, childAge, learnerName }); }}>
        <h2 className="font-bold">先填一下（都可留空，之后能改）</h2>
        <label className="block text-sm">孩子昵称<input {...FIELDS.saveProfile.childName} aria-label="孩子昵称" className={inputCls} value={childName} onChange={(e) => setChildName(e.target.value)} placeholder="如：小豆" /></label>
        <label className="block text-sm">孩子年龄<input {...FIELDS.saveProfile.childAge} aria-label="孩子年龄" className={inputCls} value={childAge} onChange={(e) => setChildAge(e.target.value)} placeholder="如：6 岁" /></label>
        <label className="block text-sm">统计学习者称呼<input {...FIELDS.saveProfile.learnerName} aria-label="统计学习者称呼" className={inputCls} value={learnerName} onChange={(e) => setLearnerName(e.target.value)} placeholder="如：我自己" /></label>
        <button type="submit" className={`${btnCls} w-full`}>开始使用</button>
        <button type="button" className="w-full rounded-full border border-[var(--border)] py-2.5 font-bold" onClick={onExamples}>先载入示例看看</button>
      </form>
    </section>
  );
}

function Home({ d, go, onSaveProfile, onExamples, onClear }: {
  d: State; go: (t: Tab, s?: StatsTab) => void;
  onSaveProfile: (v: { childName: string; childAge: string; learnerName: string }) => void;
  onExamples: () => void; onClear: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [childName, setChildName] = useState(d.profile.childName);
  const [childAge, setChildAge] = useState(d.profile.childAge);
  const [learnerName, setLearnerName] = useState(d.profile.learnerName);
  const todo = d.questions.filter((q) => q.status !== "done").length;
  const nextPlan = d.plans.find((p) => !p.done);
  const lastRun = d.runs[0];
  const unmastered = d.wrong.filter((w) => !w.mastered).length;
  return (
    <section className="space-y-4">
      <header>
        <h1 className="text-2xl font-black">{d.profile.childName ? `${d.profile.childName}的探究笔记本` : "探究笔记本"}{d.profile.childAge ? <span className="ml-2 text-base font-normal text-[var(--dim)]">{d.profile.childAge}</span> : null}</h1>
        <p className="text-sm text-[var(--dim)]">好奇心负责提问，周末负责动手，作品负责留念。</p>
      </header>
      <div className="grid grid-cols-2 gap-3">
        <button type="button" aria-label="去疑问墙" onClick={() => go("questions")} className="rounded-[1.75rem] bg-gradient-to-br from-[#f97316] to-[#f59e0b] p-5 text-left text-white">
          <p className="text-3xl" aria-hidden>💡</p>
          <p className="mt-2 text-3xl font-black">{todo}</p>
          <p className="text-sm opacity-90">个疑问待探究<br />共 {d.questions.length} 个小疑问</p>
        </button>
        <button type="button" aria-label="去统计学习" onClick={() => go("stats")} className="rounded-[1.75rem] bg-gradient-to-br from-[#2563eb] to-[#7c3aed] p-5 text-left text-white">
          <p className="text-3xl" aria-hidden>📊</p>
          <p className="mt-2 text-3xl font-black">{lastRun ? `${lastRun.score}/${lastRun.total}` : "—"}</p>
          <p className="text-sm opacity-90">最近测验成绩<br />错题待攻克 {unmastered} 道</p>
        </button>
      </div>
      <button type="button" aria-label="查看周末计划" onClick={() => go("plans")} className={`${cardCls} w-full text-left`}>
        <p className="text-sm font-bold text-[#ea580c]">下一个周末探究</p>
        {nextPlan ? <><p className="mt-1 text-lg font-black">{nextPlan.title}</p><p className="text-sm text-[var(--dim)]">{nextPlan.date || "日期未定"} · {nextPlan.theme || "主题未定"} · 约 {nextPlan.minutes} 分钟</p></>
          : <p className="mt-1 text-[var(--dim)]">还没有计划，去排一个探究游戏吧 →</p>}
      </button>
      <div className="grid grid-cols-3 gap-3 text-center">
        {([[`${d.plans.filter((p) => p.done).length}`, "完成探究"], [`${d.works.length}`, "收藏作品"], [`${d.runs.length}`, "测验次数"]] as const).map(([n, label]) => (
          <div key={label} className={cardCls}><p className="text-2xl font-black">{n}</p><p className="text-xs text-[var(--dim)]">{label}</p></div>
        ))}
      </div>
      {d.works.length > 0 && (
        <div>
          <h2 className="mb-2 font-black">最近收藏</h2>
          <div className="grid grid-cols-2 gap-3">
            {d.works.slice(0, 4).map((w) => (
              <button key={w.id} type="button" aria-label={`作品 ${w.title}`} onClick={() => go("works")} className="rounded-3xl p-4 text-left text-white" style={{ background: w.color }}>
                <p className="font-black">{w.title}</p><p className="text-xs opacity-90">{w.kind} · {"★".repeat(w.stars)}</p>
              </button>
            ))}
          </div>
        </div>
      )}
      <div className={cardCls}>
        <div className="flex items-center justify-between">
          <h2 className="font-black">我的资料</h2>
          <button type="button" className="text-sm font-bold text-[#ea580c]" onClick={() => setEditing(!editing)}>{editing ? "收起" : "编辑"}</button>
        </div>
        {!editing && <p className="mt-1 text-sm text-[var(--dim)]">孩子：{d.profile.childName || "未填"}{d.profile.childAge ? `（${d.profile.childAge}）` : ""} · 学习者：{d.profile.learnerName || "未填"}</p>}
        {editing && (
          <form className="mt-3 space-y-3" onSubmit={(e: FormEvent) => { e.preventDefault(); onSaveProfile({ childName, childAge, learnerName }); setEditing(false); }}>
            <label className="block text-sm">孩子昵称<input {...FIELDS.saveProfile.childName} aria-label="孩子昵称" className={inputCls} value={childName} onChange={(e) => setChildName(e.target.value)} /></label>
            <label className="block text-sm">孩子年龄<input {...FIELDS.saveProfile.childAge} aria-label="孩子年龄" className={inputCls} value={childAge} onChange={(e) => setChildAge(e.target.value)} /></label>
            <label className="block text-sm">统计学习者称呼<input {...FIELDS.saveProfile.learnerName} aria-label="统计学习者称呼" className={inputCls} value={learnerName} onChange={(e) => setLearnerName(e.target.value)} /></label>
            <button type="submit" className={btnCls}>保存资料</button>
          </form>
        )}
        {editing && <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" className="rounded-full border border-[var(--border)] px-4 py-2 text-sm font-bold" onClick={onExamples}>载入示例数据</button>
          {!confirmClear
            ? <button type="button" className="rounded-full border border-red-300 px-4 py-2 text-sm font-bold text-red-600" onClick={() => setConfirmClear(true)}>清空全部数据</button>
            : <button type="button" className="rounded-full bg-red-600 px-4 py-2 text-sm font-bold text-white" onClick={() => { onClear(); setConfirmClear(false); }}>确认清空（不可恢复）</button>}
        </div>}
      </div>
    </section>
  );
}

function Questions({ d, onAdd, onUpdate, onDelete }: {
  d: State;
  onAdd: (v: { text: string; category: string }) => void;
  onUpdate: (v: { id: number; status: "todo" | "doing" | "done"; answer: string }) => void;
  onDelete: (id: number) => void;
}) {
  const [text, setText] = useState("");
  const [category, setCategory] = useState("自然");
  const [filter, setFilter] = useState("全部");
  const [err, setErr] = useState("");
  const [openId, setOpenId] = useState<number | null>(null);
  const [answerDraft, setAnswerDraft] = useState("");
  const list = d.questions.filter((q) => filter === "全部" || q.status === filter);
  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-black">💡 疑问墙</h1>
      <form className={`${cardCls} space-y-3`} onSubmit={(e: FormEvent) => {
        e.preventDefault();
        if (!text.trim()) { setErr("先写下孩子的疑问"); return; }
        setErr(""); onAdd({ text: text.trim(), category }); setText("");
      }}>
        <label className="block text-sm font-bold">孩子刚问了什么？
          <input {...FIELDS.addQuestion.text} aria-label="疑问内容" className={inputCls} value={text} onChange={(e) => setText(e.target.value)} placeholder="如：为什么天是蓝色的？" />
        </label>
        {err && <p className="text-sm text-red-600">{err}</p>}
        <div className="flex flex-wrap gap-2" role="group" aria-label="疑问分类">
          {CATS.map((c) => (
            <button key={c} type="button" aria-label={`分类 ${c}`} aria-pressed={category === c} onClick={() => setCategory(c)}
              className={`rounded-full px-3.5 py-1.5 text-sm font-bold ${category === c ? "bg-[#f97316] text-white" : "bg-[var(--bg)] text-[var(--dim)]"}`}>{c}</button>
          ))}
        </div>
        <button type="submit" className={btnCls}>贴到疑问墙</button>
      </form>
      <div className="flex gap-2" role="group" aria-label="状态筛选">
        {[["全部", "全部"], ["todo", "待探究"], ["doing", "探究中"], ["done", "已解答"]].map(([v, label]) => (
          <button key={v} type="button" aria-label={`筛选 ${label}`} aria-pressed={filter === v} onClick={() => setFilter(v ?? "全部")}
            className={`rounded-full px-3.5 py-1.5 text-sm font-bold ${filter === v ? "bg-[#292524] text-white" : "bg-[var(--surface)] text-[var(--dim)] border border-[var(--border)]"}`}>{label}</button>
        ))}
      </div>
      {list.length === 0 && <p className="py-10 text-center text-[var(--dim)]">这里还空着，把第一个「为什么」贴上来吧。</p>}
      <div className="space-y-3">
        {list.map((q) => (
          <article key={q.id} className={cardCls} style={{ borderTop: `6px solid ${STATUS[q.status]?.color}` }}>
            <div className="flex items-start justify-between gap-2">
              <p className="text-lg font-bold">{q.text}</p>
              <span className="shrink-0 rounded-full px-2.5 py-1 text-xs font-bold text-white" style={{ background: STATUS[q.status]?.color }}>{STATUS[q.status]?.label}</span>
            </div>
            <p className="mt-1 text-xs text-[var(--dim)]">{q.category} · {new Date(q.createdAt).toLocaleDateString("zh-CN")}</p>
            {q.answer && <p className="mt-2 rounded-2xl bg-[var(--bg)] p-3 text-sm">🔎 {q.answer}</p>}
            {openId === q.id ? (
              <div className="mt-3 space-y-2">
                <label className="block text-sm font-bold">探究发现 / 答案
                  <textarea {...FIELDS.updateQuestion.answer} aria-label={`疑问 ${q.id} 的发现`} className={inputCls} rows={3} value={answerDraft} onChange={(e) => setAnswerDraft(e.target.value)} placeholder="一起查到或实验发现了什么？" />
                </label>
                <div className="flex flex-wrap gap-2">
                  {(["todo", "doing", "done"] as const).map((s) => (
                    <button key={s} type="button" aria-label={`设为${STATUS[s]?.label}`} onClick={() => { onUpdate({ id: q.id, status: s, answer: answerDraft }); setOpenId(null); }}
                      className="rounded-full px-4 py-2 text-sm font-bold text-white" style={{ background: STATUS[s]?.color }}>{STATUS[s]?.label}</button>
                  ))}
                  <button type="button" className="rounded-full border border-[var(--border)] px-4 py-2 text-sm font-bold" onClick={() => setOpenId(null)}>取消</button>
                </div>
              </div>
            ) : (
              <div className="mt-3 flex gap-2">
                <button type="button" aria-label={`记录发现 ${q.text}`} className="rounded-full bg-[var(--bg)] px-4 py-2 text-sm font-bold" onClick={() => { setOpenId(q.id); setAnswerDraft(q.answer); }}>记录发现</button>
                <button type="button" aria-label={`删除疑问 ${q.text}`} className="rounded-full px-4 py-2 text-sm font-bold text-red-600" onClick={() => onDelete(q.id)}>删除</button>
              </div>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}

function Plans({ d, onAdd, onToggle, onDelete }: {
  d: State;
  onAdd: (v: { title: string; date: string; theme: string; materials: string; steps: string; minutes: number }) => void;
  onToggle: (v: { id: number; done: boolean }) => void;
  onDelete: (id: number) => void;
}) {
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [theme, setTheme] = useState("");
  const [materials, setMaterials] = useState("");
  const [steps, setSteps] = useState("");
  const [minutes, setMinutes] = useState(60);
  const [err, setErr] = useState("");
  const [showForm, setShowForm] = useState(false);
  const ideas = ["影子追踪", "纸桥承重", "种子发芽观察", "冰块融化比赛", "磁铁寻宝", "自制风向标", "水位与浮沉", "昆虫旅馆"];
  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-black">▦ 周末探究游戏</h1>
        <button type="button" className={btnCls} onClick={() => setShowForm(!showForm)}>{showForm ? "收起" : "＋ 新计划"}</button>
      </div>
      {showForm && (
        <form className={`${cardCls} space-y-3`} onSubmit={(e: FormEvent) => {
          e.preventDefault();
          if (!title.trim()) { setErr("先给计划起个名字"); return; }
          setErr(""); onAdd({ title: title.trim(), date, theme, materials, steps, minutes });
          setTitle(""); setTheme(""); setMaterials(""); setSteps(""); setShowForm(false);
        }}>
          <div className="flex flex-wrap gap-2" aria-label="灵感点子">
            {ideas.map((i) => <button key={i} type="button" aria-label={`点子 ${i}`} className="rounded-full bg-[#fff7ed] px-3 py-1.5 text-sm font-bold text-[#ea580c]" onClick={() => setTitle(i)}>{i}</button>)}
          </div>
          <label className="block text-sm font-bold">计划名称<input {...FIELDS.addPlan.title} aria-label="计划名称" className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} /></label>
          {err && <p className="text-sm text-red-600">{err}</p>}
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm font-bold">日期<input {...FIELDS.addPlan.date} aria-label="计划日期" type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} /></label>
            <label className="block text-sm font-bold">预计分钟<input {...FIELDS.addPlan.minutes} aria-label="预计分钟" className={inputCls} value={minutes} onChange={(e) => setMinutes(Number(e.target.value) || 60)} /></label>
          </div>
          <label className="block text-sm font-bold">探究主题<input {...FIELDS.addPlan.theme} aria-label="探究主题" className={inputCls} value={theme} onChange={(e) => setTheme(e.target.value)} placeholder="如：光与影 / 浮沉 / 植物" /></label>
          <label className="block text-sm font-bold">准备材料<input {...FIELDS.addPlan.materials} aria-label="准备材料" className={inputCls} value={materials} onChange={(e) => setMaterials(e.target.value)} placeholder="如：粉笔、卷尺、玩具小熊" /></label>
          <label className="block text-sm font-bold">玩法步骤<textarea {...FIELDS.addPlan.steps} aria-label="玩法步骤" className={inputCls} rows={4} value={steps} onChange={(e) => setSteps(e.target.value)} placeholder={"1. 先猜一猜\n2. 动手试一试\n3. 说说发现了什么"} /></label>
          <button type="submit" className={btnCls}>加入计划</button>
        </form>
      )}
      {d.plans.length === 0 && <p className="py-10 text-center text-[var(--dim)]">还没有计划，点「＋ 新计划」排一个周末探究游戏。</p>}
      <div className="space-y-3">
        {d.plans.map((p) => (
          <article key={p.id} className={`${cardCls} ${p.done ? "opacity-70" : ""}`}>
            <div className="flex items-start justify-between gap-2">
              <h2 className={`text-lg font-black ${p.done ? "line-through" : ""}`}>{p.title}</h2>
              <span className="shrink-0 rounded-full bg-[#fff7ed] px-2.5 py-1 text-xs font-bold text-[#ea580c]">{p.date || "未定日期"}</span>
            </div>
            <p className="text-sm text-[var(--dim)]">{p.theme ? `${p.theme} · ` : ""}约 {p.minutes} 分钟</p>
            {p.materials && <p className="mt-2 text-sm">🧰 {p.materials}</p>}
            {p.steps && <p className="mt-2 whitespace-pre-line rounded-2xl bg-[var(--bg)] p-3 text-sm">{p.steps}</p>}
            <div className="mt-3 flex gap-2">
              <button type="button" aria-label={`${p.done ? "恢复" : "完成"}计划 ${p.title}`} className={`rounded-full px-4 py-2 text-sm font-bold text-white ${p.done ? "bg-[#78716c]" : "bg-[#16a34a]"}`} onClick={() => onToggle({ id: p.id, done: !p.done })}>{p.done ? "↩ 恢复" : "✓ 玩完了"}</button>
              <button type="button" aria-label={`删除计划 ${p.title}`} className="rounded-full px-4 py-2 text-sm font-bold text-red-600" onClick={() => onDelete(p.id)}>删除</button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function Works({ d, onAdd, onDelete }: {
  d: State;
  onAdd: (v: { title: string; kind: string; note: string; stars: number; color: string; date: string }) => void;
  onDelete: (id: number) => void;
}) {
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState("手工");
  const [note, setNote] = useState("");
  const [stars, setStars] = useState(5);
  const [color, setColor] = useState(WORK_COLORS[0] ?? "#f97316");
  const [date, setDate] = useState("");
  const [err, setErr] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [review, setReview] = useState<number | null>(null);
  const reviewed = useMemo(() => d.works.find((w) => w.id === review), [d.works, review]);
  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-black">★ 作品收藏</h1>
        <button type="button" className={btnCls} onClick={() => setShowForm(!showForm)}>{showForm ? "收起" : "＋ 收藏作品"}</button>
      </div>
      {showForm && (
        <form className={`${cardCls} space-y-3`} onSubmit={(e: FormEvent) => {
          e.preventDefault();
          if (!title.trim()) { setErr("先给作品起个名字"); return; }
          setErr(""); onAdd({ title: title.trim(), kind, note, stars, color, date });
          setTitle(""); setNote(""); setShowForm(false);
        }}>
          <label className="block text-sm font-bold">作品名称<input {...FIELDS.addWork.title} aria-label="作品名称" className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} /></label>
          {err && <p className="text-sm text-red-600">{err}</p>}
          <div className="flex flex-wrap gap-2" role="group" aria-label="作品类型">
            {WORK_KINDS.map((k) => (
              <button key={k} type="button" aria-label={`类型 ${k}`} aria-pressed={kind === k} onClick={() => setKind(k)}
                className={`rounded-full px-3.5 py-1.5 text-sm font-bold ${kind === k ? "bg-[#7c3aed] text-white" : "bg-[var(--bg)] text-[var(--dim)]"}`}>{k}</button>
            ))}
          </div>
          <label className="block text-sm font-bold">过程回顾<textarea {...FIELDS.addWork.note} aria-label="过程回顾" className={inputCls} rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="怎么做的？发现了什么？孩子说了什么？" /></label>
          <div className="flex items-center gap-3">
            <span className="text-sm font-bold">喜爱度</span>
            {[1, 2, 3, 4, 5].map((s) => (
              <button key={s} type="button" aria-label={`${s} 星`} aria-pressed={stars === s} onClick={() => setStars(s)} className={`text-2xl ${s <= stars ? "text-[#f59e0b]" : "text-[var(--border)]"}`}>★</button>
            ))}
          </div>
          <div className="flex items-center gap-2" role="group" aria-label="封面颜色">
            <span className="text-sm font-bold">封面色</span>
            {WORK_COLORS.map((c) => (
              <button key={c} type="button" aria-label={`封面色 ${c}`} aria-pressed={color === c} onClick={() => setColor(c)}
                className={`h-9 w-9 rounded-full ${color === c ? "ring-4 ring-offset-2 ring-[#292524]" : ""}`} style={{ background: c }} />
            ))}
          </div>
          <label className="block text-sm font-bold">完成日期<input {...FIELDS.addWork.date} aria-label="完成日期" type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} /></label>
          <button type="submit" className={btnCls}>收藏起来</button>
        </form>
      )}
      {reviewed && (
        <article className="rounded-[2rem] p-6 text-white" style={{ background: reviewed.color }}>
          <p className="text-xs font-bold opacity-80">回顾中 · {reviewed.kind}{reviewed.date ? ` · ${reviewed.date}` : ""}</p>
          <h2 className="mt-1 text-2xl font-black">{reviewed.title}</h2>
          <p className="mt-1">{"★".repeat(reviewed.stars)}{"☆".repeat(5 - reviewed.stars)}</p>
          {reviewed.note && <p className="mt-3 whitespace-pre-line text-sm leading-relaxed">{reviewed.note}</p>}
          <button type="button" className="mt-4 rounded-full bg-white/20 px-4 py-2 text-sm font-bold" onClick={() => setReview(null)}>关闭回顾</button>
        </article>
      )}
      {d.works.length === 0 && <p className="py-10 text-center text-[var(--dim)]">还没有收藏。探究过程中的画、模型、观察册，都值得留下来。</p>}
      <div className="grid grid-cols-2 gap-3">
        {d.works.map((w) => (
          <article key={w.id} className="rounded-3xl p-4 text-white" style={{ background: w.color }}>
            <button type="button" aria-label={`回顾作品 ${w.title}`} className="w-full text-left" onClick={() => setReview(w.id)}>
              <p className="text-xs font-bold opacity-80">{w.kind}{w.date ? ` · ${w.date}` : ""}</p>
              <h2 className="mt-1 font-black leading-snug">{w.title}</h2>
              <p className="mt-1 text-sm">{"★".repeat(w.stars)}</p>
              {w.note && <p className="mt-2 line-clamp-3 text-xs leading-relaxed opacity-90">{w.note}</p>}
            </button>
            <button type="button" aria-label={`删除作品 ${w.title}`} className="mt-3 rounded-full bg-white/20 px-3 py-1 text-xs font-bold" onClick={() => onDelete(w.id)}>删除</button>
          </article>
        ))}
      </div>
    </section>
  );
}

function Stats({ d, sub, setSub, onRecord, onMastered, onDeleteWrong }: {
  d: State; sub: StatsTab; setSub: (s: StatsTab) => void;
  onRecord: (v: { score: number; total: number; wrong: { qid: string; picked: number }[]; correctQids: string[] }) => void;
  onMastered: (v: { id: number; mastered: boolean }) => void;
  onDeleteWrong: (id: number) => void;
}) {
  const unmastered = d.wrong.filter((w) => !w.mastered).length;
  return (
    <section className="space-y-4">
      <div>
        <h1 className="text-2xl font-black text-[#1d4ed8]">Σ 统计检定实验室</h1>
        <p className="text-sm text-[var(--dim)]">{d.profile.learnerName ? `${d.profile.learnerName}，` : ""}概念卡打底、公式速查、测验检验、错题复盘。</p>
      </div>
      <div className="grid grid-cols-4 gap-2" role="tablist" aria-label="统计学习分区">
        {([["concepts", "概念卡"], ["formulas", "公式"], ["quiz", "测验"], ["wrong", `错题${unmastered ? ` ${unmastered}` : ""}`]] as [StatsTab, string][]).map(([s, label]) => (
          <button key={s} type="button" role="tab" aria-selected={sub === s} aria-label={label} onClick={() => setSub(s)}
            className={`rounded-full py-2.5 text-sm font-bold ${sub === s ? "bg-[#2563eb] text-white" : "border border-[var(--border)] bg-[var(--surface)] text-[var(--dim)]"}`}>{label}</button>
        ))}
      </div>
      {sub === "concepts" && <Concepts />}
      {sub === "formulas" && (
        <div className="space-y-3">
          {FORMULAS.map((f) => (
            <article key={f.name} className={cardCls}>
              <h2 className="font-black text-[#1d4ed8]">{f.name}</h2>
              <p className="mt-2 rounded-2xl bg-[#eff6ff] p-3 text-center font-mono text-base font-bold text-[#1e3a8a]">{f.formula}</p>
              <p className="mt-2 text-sm text-[var(--dim)]">{f.note}</p>
            </article>
          ))}
        </div>
      )}
      {sub === "quiz" && <Quiz runs={d.runs} onRecord={onRecord} goWrong={() => setSub("wrong")} />}
      {sub === "wrong" && <WrongBook d={d} onMastered={onMastered} onDelete={onDeleteWrong} goQuiz={() => setSub("quiz")} />}
    </section>
  );
}

function Concepts() {
  const [flipped, setFlipped] = useState<Set<string>>(new Set());
  const toggle = (term: string) => setFlipped((prev) => {
    const next = new Set(prev);
    if (next.has(term)) next.delete(term); else next.add(term);
    return next;
  });
  return (
    <div>
      <p className="mb-3 text-sm text-[var(--dim)]">点卡片翻面看讲解，已翻 {flipped.size}/{CONCEPTS.length}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {CONCEPTS.map((c) => {
          const open = flipped.has(c.term);
          return (
            <button key={c.term} type="button" aria-label={`概念卡 ${c.term}${open ? "（已翻开）" : ""}`} aria-pressed={open} onClick={() => toggle(c.term)}
              className={`min-h-40 rounded-3xl p-5 text-left transition-colors ${open ? "border border-[#bfdbfe] bg-[var(--surface)]" : "bg-gradient-to-br from-[#2563eb] to-[#7c3aed] text-white"}`}>
              {!open ? (
                <><p className="text-xl font-black">{c.term}</p><p className="mt-1 text-sm opacity-80">{c.en}</p><p className="mt-6 text-sm font-bold opacity-90">点我翻面 →</p></>
              ) : (
                <><p className="font-black text-[#1d4ed8]">{c.term}</p><p className="mt-2 text-sm leading-relaxed">{c.def}</p><p className="mt-2 rounded-xl bg-[#fff7ed] p-2.5 text-sm text-[#9a3412]">💡 {c.tip}</p></>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Quiz({ runs, onRecord, goWrong }: {
  runs: State["runs"];
  onRecord: (v: { score: number; total: number; wrong: { qid: string; picked: number }[]; correctQids: string[] }) => void;
  goWrong: () => void;
}) {
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<Record<string, number>>({});
  const [finished, setFinished] = useState(false);
  const q = QUIZ[idx];
  const answered = Object.keys(picked).length;
  const score = QUIZ.filter((x) => picked[x.id] === x.answer).length;

  const finish = () => {
    onRecord({
      score, total: QUIZ.length,
      wrong: QUIZ.filter((x) => picked[x.id] !== x.answer).map((x) => ({ qid: x.id, picked: picked[x.id] ?? -1 })),
      correctQids: QUIZ.filter((x) => picked[x.id] === x.answer).map((x) => x.id),
    });
    setFinished(true);
  };
  const restart = () => { setIdx(0); setPicked({}); setFinished(false); };

  if (finished) {
    return (
      <div className={`${cardCls} text-center`}>
        <p className="text-5xl" aria-hidden>{score >= 10 ? "🏆" : score >= 7 ? "🎯" : "🌱"}</p>
        <h2 className="mt-2 text-2xl font-black">{score} / {QUIZ.length}</h2>
        <p className="mt-1 text-sm text-[var(--dim)]">{score === QUIZ.length ? "全对，检定概念已经拿捏了。" : `答错 ${QUIZ.length - score} 道，已自动收进错题本。`}</p>
        <div className="mt-4 flex justify-center gap-2">
          <button type="button" className={btnCls} onClick={restart}>再测一次</button>
          <button type="button" className="rounded-full border border-[var(--border)] px-5 py-2.5 font-bold" onClick={goWrong}>去看错题本</button>
        </div>
      </div>
    );
  }
  if (!q) return null;
  const myPick = picked[q.id];
  return (
    <div className="space-y-3">
      {runs.length > 0 && <p className="text-sm text-[var(--dim)]">历史：{runs.slice(0, 5).map((r) => `${r.score}/${r.total}`).join(" · ")}</p>}
      <div className="h-2.5 overflow-hidden rounded-full bg-[var(--border)]" role="progressbar" aria-valuenow={answered} aria-valuemax={QUIZ.length} aria-label="答题进度">
        <div className="h-full bg-[#2563eb] transition-all" style={{ width: `${(answered / QUIZ.length) * 100}%` }} />
      </div>
      <article className={cardCls}>
        <p className="text-xs font-bold text-[#2563eb]">第 {idx + 1} / {QUIZ.length} 题 · {q.topic}</p>
        <h2 className="mt-2 text-lg font-black leading-relaxed">{q.q}</h2>
        <div className="mt-4 space-y-2">
          {q.options.map((opt, i) => {
            const isPicked = myPick === i;
            const revealed = myPick !== undefined;
            const cls = revealed && i === q.answer ? "border-[#16a34a] bg-[#f0fdf4] font-bold"
              : revealed && isPicked ? "border-[#dc2626] bg-[#fef2f2] font-bold"
              : "border-[var(--border)]";
            return (
              <button key={opt} type="button" aria-label={`选项 ${"ABCD"[i]}：${opt}`} aria-pressed={isPicked}
                onClick={() => setPicked((p) => ({ ...p, [q.id]: i }))}
                className={`w-full rounded-2xl border-2 p-3.5 text-left text-base ${cls}`}>
                <span className="mr-2 font-black text-[#2563eb]">{"ABCD"[i]}</span>{opt}
                {revealed && i === q.answer ? " ✓" : revealed && isPicked ? " ✗" : ""}
              </button>
            );
          })}
        </div>
        {myPick !== undefined && (
          <p className={`mt-3 rounded-2xl p-3 text-sm leading-relaxed ${myPick === q.answer ? "bg-[#f0fdf4] text-[#166534]" : "bg-[#fef2f2] text-[#991b1b]"}`}>
            {myPick === q.answer ? "答对了！" : `答错了，正确答案是 ${"ABCD"[q.answer]}。`}{q.why}
          </p>
        )}
      </article>
      <div className="flex gap-2">
        <button type="button" aria-label="上一题" disabled={idx === 0} className="flex-1 rounded-full border border-[var(--border)] bg-[var(--surface)] py-3 font-bold disabled:opacity-40" onClick={() => setIdx(idx - 1)}>← 上一题</button>
        {idx < QUIZ.length - 1
          ? <button type="button" aria-label="下一题" className="flex-1 rounded-full bg-[#2563eb] py-3 font-bold text-white" onClick={() => setIdx(idx + 1)}>下一题 →</button>
          : <button type="button" aria-label="交卷" disabled={answered < QUIZ.length} className="flex-1 rounded-full bg-[#16a34a] py-3 font-bold text-white disabled:opacity-40" onClick={finish}>{answered < QUIZ.length ? `还剩 ${QUIZ.length - answered} 题` : "交卷看成绩"}</button>}
      </div>
    </div>
  );
}

function WrongBook({ d, onMastered, onDelete, goQuiz }: {
  d: State;
  onMastered: (v: { id: number; mastered: boolean }) => void;
  onDelete: (id: number) => void;
  goQuiz: () => void;
}) {
  const [showAnswer, setShowAnswer] = useState<Set<number>>(new Set());
  if (d.wrong.length === 0) {
    return (
      <div className={`${cardCls} py-10 text-center`}>
        <p className="text-4xl" aria-hidden>🎉</p>
        <p className="mt-2 font-bold">错题本是空的</p>
        <p className="text-sm text-[var(--dim)]">去做一次测验，答错的题会自动收进来。</p>
        <button type="button" className={`${btnCls} mt-4`} onClick={goQuiz}>开始测验</button>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      {d.wrong.map((w) => {
        const q = QUIZ.find((x) => x.id === w.qid);
        if (!q) return null;
        const open = showAnswer.has(w.id);
        return (
          <article key={w.id} className={`${cardCls} ${w.mastered ? "opacity-60" : ""}`}>
            <div className="flex items-start justify-between gap-2">
              <p className="text-xs font-bold text-[#2563eb]">{q.topic} · 错过 {w.times} 次</p>
              {w.mastered && <span className="rounded-full bg-[#16a34a] px-2.5 py-1 text-xs font-bold text-white">已掌握</span>}
            </div>
            <h2 className="mt-1 font-black leading-relaxed">{q.q}</h2>
            <p className="mt-2 text-sm text-[#991b1b]">你选了：{w.picked >= 0 ? `${"ABCD"[w.picked]}. ${q.options[w.picked] ?? ""}` : "未作答"}</p>
            {open && (
              <div className="mt-2 rounded-2xl bg-[#f0fdf4] p-3 text-sm leading-relaxed text-[#166534]">
                <p className="font-bold">正确答案：{"ABCD"[q.answer]}. {q.options[q.answer]}</p>
                <p className="mt-1">{q.why}</p>
              </div>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" aria-label={`${open ? "收起" : "查看"}答案 ${q.q}`} className="rounded-full bg-[#eff6ff] px-4 py-2 text-sm font-bold text-[#1d4ed8]"
                onClick={() => setShowAnswer((prev) => { const n = new Set(prev); if (n.has(w.id)) n.delete(w.id); else n.add(w.id); return n; })}>
                {open ? "收起答案" : "看答案与讲解"}
              </button>
              <button type="button" aria-label={`${w.mastered ? "取消掌握" : "标记掌握"} ${q.q}`} className={`rounded-full px-4 py-2 text-sm font-bold text-white ${w.mastered ? "bg-[#78716c]" : "bg-[#16a34a]"}`}
                onClick={() => onMastered({ id: w.id, mastered: !w.mastered })}>{w.mastered ? "还没掌握" : "✓ 已掌握"}</button>
              <button type="button" aria-label={`移除错题 ${q.q}`} className="rounded-full px-4 py-2 text-sm font-bold text-red-600" onClick={() => onDelete(w.id)}>移除</button>
            </div>
          </article>
        );
      })}
    </div>
  );
}
