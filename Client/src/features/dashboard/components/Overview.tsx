import { Clock3, Crown, Database, Layers3, Settings2, Star, Target, Zap } from "lucide-react";
const styles = {
  summaryStrip:"grid min-h-20 grid-cols-[1.35fr_1fr_1fr_1.2fr_175px] items-center rounded-[9px] border border-[#deded1] bg-white/20 px-[13px] py-[9px] max-[1180px]:grid-cols-[1.3fr_.9fr_.9fr_1.1fr_145px] max-[850px]:grid-cols-2 max-[850px]:gap-2 max-[850px]:[&>button]:col-span-full max-[850px]:[&>button]:mt-1 max-[850px]:[&>button]:mx-0 max-[560px]:p-2 [&>div:nth-child(2n)]:max-[850px]:border-l [&>div:nth-child(2n)]:max-[850px]:border-[#deded1] [&>div:nth-child(2n)]:max-[850px]:pl-3 [&>div:nth-child(4)]:max-[850px]:hidden",
  summaryItem:"flex min-h-[49px] min-w-0 items-center gap-3 border-r border-[#e3e2d8] px-[13px] first:pl-0 max-[1180px]:gap-2 max-[1180px]:px-2 max-[850px]:border-0 max-[850px]:p-[5px] max-[560px]:gap-[7px] [&_small]:mb-[5px] [&_small]:block [&_small]:text-[10px] [&_small]:text-[#666960] [&_b]:block [&_b]:overflow-hidden [&_b]:text-ellipsis [&_b]:whitespace-nowrap [&_b]:text-[11px] [&_b]:font-semibold [&_em]:mt-[5px] [&_em]:block [&_em]:whitespace-nowrap [&_em]:text-[9px] [&_em]:not-italic [&_em]:text-[#8a8c83] max-[560px]:[&_b]:text-[9px] max-[560px]:[&_em]:text-[8px]",
  summaryIcon:"grid size-[43px] shrink-0 place-items-center rounded-full bg-[#f0efe4] text-[#21231e] max-[1180px]:size-9 max-[560px]:size-8",
  runButton:"ml-[14px] flex h-[35px] cursor-pointer items-center justify-center gap-[10px] rounded-[7px] border-0 bg-[#252721] text-[11px] font-semibold text-white max-[850px]:ml-0 [&>span]:text-[17px] [&>b]:text-lg [&>b]:font-normal",
  scoreGrid:"grid grid-cols-[repeat(4,minmax(0,1fr))_minmax(185px,1.04fr)] gap-[10px] max-[1180px]:grid-cols-4 max-[850px]:grid-cols-2 max-[560px]:gap-[7px]",
  scoreCard:"relative flex min-h-28 min-w-0 gap-3 rounded-[10px] border border-[#deded1] bg-white/20 p-3 max-[560px]:min-h-[105px] max-[560px]:gap-[7px] max-[560px]:px-[7px] max-[560px]:py-[9px]",
  scoreIcon:"grid size-[37px] shrink-0 place-items-center rounded-full bg-[#f0efe4] text-[#21231e] max-[560px]:size-[31px]",
  scoreCopy:"min-w-0 [&_small]:mb-[3px] [&_small]:mt-0.5 [&_small]:block [&_small]:text-[10px] [&_strong]:block [&_strong]:text-[23px] [&_strong]:leading-[1.1] [&_strong]:tracking-[-.7px] [&_em]:mt-1 [&_em]:block [&_em]:overflow-hidden [&_em]:text-ellipsis [&_em]:whitespace-nowrap [&_em]:text-[9px] [&_em]:not-italic [&_em]:text-[#73766d] max-[560px]:[&_small]:text-[9px] max-[560px]:[&_strong]:text-xl max-[560px]:[&_em]:text-[8px]",
  badge:"mt-[7px] inline-block rounded-[10px] bg-[#edeee0] px-2 py-[3px] text-[9px] max-[560px]:text-[8px]",
  crown:"absolute right-[13px] top-[13px] max-[560px]:right-[7px] max-[560px]:top-2 max-[560px]:w-4",
  winnerCard:"relative min-h-28 min-w-0 rounded-[10px] border border-[#deded1] bg-[linear-gradient(120deg,#f6f4e9,#fbfaf3)] px-[18px] py-[14px] max-[1180px]:hidden [&>small]:mb-[10px] [&>small]:ml-[18px] [&>small]:block [&>small]:-rotate-[5deg] [&>small]:text-[10px] [&>small]:italic [&>b]:mx-auto [&>b]:block [&>b]:w-max [&>b]:max-w-full [&>b]:-rotate-[5deg] [&>b]:rounded-[9px] [&>b]:border-[1.5px] [&>b]:border-[#252721] [&>b]:px-[13px] [&>b]:py-[9px] [&>b]:text-xs [&>b]:font-medium [&>b]:leading-[1.5] [&>span]:absolute [&>span]:bottom-[10px] [&>span]:right-[17px] [&>span]:text-[27px]",
};

const cards = [
  { title: "Best Accuracy", score: "0.98", model: "Random Forest (StandardScaler)", badge: "#1 Overall", icon: Target, crown: true },
  { title: "Best F1 Score", score: "0.97", model: "XGBoost (MinMaxScaler)", badge: "#1 F1 Score", icon: Star },
  { title: "Best Precision", score: "0.97", model: "Random Forest (StandardScaler)", badge: "#1 Precision", icon: Zap },
  { title: "Best Recall", score: "0.96", model: "Logistic Regression (MinMaxScaler)", badge: "#1 Recall", icon: Target },
];

export function SummaryStrip() {
  return <section className={styles.summaryStrip}><div className={styles.summaryItem}><span className={styles.summaryIcon}><Database size={22} /></span><div><small>Dataset</small><b>Customer_Churn.csv</b><em>4,860 rows&nbsp; · &nbsp;12 features&nbsp; · &nbsp;Classification</em></div></div><div className={styles.summaryItem}><span className={styles.summaryIcon}><Settings2 size={22} /></span><div><small>Features</small><b>12 columns</b><em>(scaling applied to 3 columns)</em></div></div><div className={styles.summaryItem}><span className={styles.summaryIcon}><Layers3 size={22} /></span><div><small>Models Tested</small><b>16 models</b><em>(with &amp; without scaling)</em></div></div><div className={styles.summaryItem}><span className={styles.summaryIcon}><Clock3 size={22} /></span><div><small>Completed</small><b>Apr 28, 2025 · 10:24 AM</b><em>Took 2m 34s</em></div></div><button className={styles.runButton}><span>▷</span> Run New Analysis <b>›</b></button></section>;
}

export function ScoreCards() {
  return <section className={styles.scoreGrid}>{cards.map(({ title, score, model, badge, icon: Icon, crown }) => <article className={styles.scoreCard} key={title}><span className={styles.scoreIcon}><Icon size={20} /></span><div className={styles.scoreCopy}><small>{title}</small><strong>{score}</strong><em>{model}</em><span className={styles.badge}>{badge}</span></div>{crown && <Crown className={styles.crown} size={20} />}</article>)}<article className={styles.winnerCard}><small>✳ &nbsp; Top Performer</small><b>Random Forest<br />+ StandardScaler</b><span>↗</span></article></section>;
}
