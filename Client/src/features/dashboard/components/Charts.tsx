import { useState } from "react";
import { BarChart3, LineChart } from "lucide-react";
import type { Metric } from "../data";
const styles = {
  panel:"min-w-0 rounded-[9px] border border-[#deded1] bg-white/20 [&_h2]:m-0 [&_h2]:text-[13px] [&_h2]:font-semibold [&_h2]:tracking-[-.2px]",
  performance:"p-3 pb-[9px] max-[850px]:col-span-full max-[560px]:col-auto",
  panelHeading:"flex items-center justify-between gap-2 [&_h2]:max-[560px]:text-[11px]",
  chartActions:"flex items-center gap-[3px] [&>button]:grid [&>button]:size-[27px] [&>button]:h-6 [&>button]:cursor-pointer [&>button]:place-items-center [&>button]:rounded-md [&>button]:border [&>button]:border-transparent [&>button]:bg-transparent [&>button]:text-[#56594f] [&>button]:hover:bg-[#f0efe5] [&>button]:max-[560px]:size-6",
  activeChart:"!bg-[#74795d] !text-white",
  metricPills:"flex rounded-[14px] bg-[#f0efe6] p-0.5 [&>span]:rounded-xl [&>span]:px-2 [&>span]:py-[5px] [&>span]:text-[8px] [&>span]:text-[#5d6059] max-[560px]:[&>span]:p-[5px] max-[560px]:[&>span]:text-[7px]",
  activePill:"!bg-[#282a24] !text-white",
  barChart:"mt-[9px] grid h-[147px] grid-cols-[32px_1fr] min-[1500px]:h-[165px]",
  yLabels:"flex flex-col items-end justify-between pb-5 pr-1 pt-[3px] text-[9px] text-[#777a71]",
  plot:"relative min-w-0 border-b border-[#96988e]",
  gridLines:"absolute inset-x-0 bottom-px top-[3px] flex flex-col justify-between [&>i]:border-t [&>i]:border-[#e9e8de]",
  barGroups:"absolute inset-x-0 bottom-0 top-1 flex items-stretch justify-around",
  barGroup:"flex min-w-0 flex-1 flex-col items-center justify-end",
  bars:"relative flex w-full max-w-[49px] flex-1 items-end justify-center gap-[3px] [&>i]:z-[1] [&>i]:block [&>i]:min-h-[3px] [&>i]:w-[29%] [&>i]:rounded-t-[3px] [&>i]:border [&>i]:border-b-0 [&>i]:border-[#aaa99f] [&>i]:bg-[#c8c9c3] [&>span]:absolute [&>span]:z-[2] [&>span]:size-[7px] [&>span]:rounded-full [&>span]:bg-[#373a32] [&>span]:shadow-[0_-30px_0_-1px_#aaa]",
  oliveBar:"!border-[#a2a68a] !bg-[#a7aa90]",
  darkBar:"!border-[#30322e] !bg-[#3c3e39]",
  linePoint:"",
  barLabel:"h-[19px] whitespace-nowrap pt-[6px] text-[8px] text-[#343630] max-[560px]:text-[7px]",
  legend:"flex justify-center gap-[25px] pt-[3px] text-[9px] text-[#73766d] max-[560px]:gap-3 max-[560px]:text-[8px] [&>span]:flex [&>span]:items-center [&>span]:gap-[6px] [&_i]:size-[10px] [&_i]:rounded-[3px] [&_i]:border [&_i]:border-[#aaa99f] [&_i]:bg-[#c8c9c3] [&>span:nth-child(2)_i]:border-[#a2a68a] [&>span:nth-child(2)_i]:bg-[#a7aa90] [&>span:nth-child(3)_i]:border-[#30322e] [&>span:nth-child(3)_i]:bg-[#3c3e39]",
  radarPanel:"p-3 max-[560px]:col-auto",
  radarContent:"relative flex h-[185px] items-center justify-start pl-0.5 min-[1500px]:h-[198px] max-[560px]:justify-center [&>svg]:h-[175px] [&>svg]:w-[min(64%,190px)] [&>svg]:overflow-visible max-[560px]:[&>svg]:w-[60%] [&>span]:absolute [&>span]:text-[8px] [&>span]:text-[#55584f]",
  radarGrid:"[&_polygon]:fill-none [&_polygon]:stroke-[#e2e1d7] [&_polygon]:[stroke-width:1] [&_path]:fill-none [&_path]:stroke-[#e2e1d7] [&_path]:[stroke-width:1]",
  radarOne:"fill-[rgba(101,119,81,.10)] stroke-[#536a4d] stroke-2",
  radarTwo:"fill-[rgba(160,164,134,.13)] stroke-[#999d7c] stroke-2",
  radarDots:"[&_circle]:fill-[#405a3e]",
  radarTop:"left-[31%] top-3",
  radarRight:"left-[59%] top-[88px]",
  radarBottom:"bottom-0 left-[39%]",
  radarLeft:"bottom-[7px] left-[3%]",
  radarLegend:"ml-[-2px] grid gap-[13px] text-[8px] leading-[1.45] text-[#55584f] [&>span]:relative [&>span]:pl-3 [&_i]:absolute [&_i]:left-0 [&_i]:top-[3px] [&_i]:size-[7px] [&_i]:rounded-full [&_i]:bg-[#405a3e] [&>span:nth-child(2)_i]:bg-[#999d7c] [&>span:nth-child(3)_i]:bg-[#aaa99f] max-[560px]:ml-0.5",
};

const modelNames = ["Random Forest", "XGBoost", "Logistic Reg.", "SVM", "KNN", "Gradient Boosting"];
const values: Record<Metric, number[]> = {
  Accuracy: [.80, .81, .73, .79, .77, .78], Precision: [.78, .80, .71, .76, .74, .77], Recall: [.77, .76, .72, .74, .69, .75], "F1 Score": [.79, .79, .72, .77, .73, .76],
};

export function PerformancePanel({ metric }: { metric: Metric }) {
  const [chart, setChart] = useState<"bar" | "line">("bar");
  return <article className={`${styles.panel} ${styles.performance}`}><div className={styles.panelHeading}><h2>Model Performance Comparison</h2><div className={styles.chartActions}><div className={styles.metricPills}>{["Accuracy", "Precision", "Recall", "F1 Score"].map((item) => <span className={item === metric ? styles.activePill : ""} key={item}>{item}</span>)}</div><button className={chart === "bar" ? styles.activeChart : ""} onClick={() => setChart("bar")} aria-label="Bar chart"><BarChart3 size={15} /></button><button className={chart === "line" ? styles.activeChart : ""} onClick={() => setChart("line")} aria-label="Line chart"><LineChart size={15} /></button></div></div><div className={styles.barChart}><div className={styles.yLabels}><span>1.00</span><span>0.75</span><span>0.50</span><span>0.25</span><span>0.00</span></div><div className={styles.plot}><div className={styles.gridLines}><i /><i /><i /><i /><i /></div><div className={styles.barGroups}>{modelNames.map((name, i) => <div className={styles.barGroup} key={name}><div className={styles.bars}>{chart === "bar" ? <><i style={{ height: `${values[metric][i] * 100}%` }} /><i className={styles.oliveBar} style={{ height: `${Math.min(values[metric][i] * 100 + 7, 98)}%` }} /><i className={styles.darkBar} style={{ height: `${Math.min(values[metric][i] * 100 + 10, 99)}%` }} /></> : <span className={styles.linePoint} style={{ bottom: `${values[metric][i] * 100}%` }} />}</div><small className={styles.barLabel}>{name}</small></div>)}</div></div></div><div className={styles.legend}><span><i />No Scaling</span><span><i />MinMaxScaler</span><span><i />StandardScaler</span></div></article>;
}

export function RadarPanel() {
  return <article className={`${styles.panel} ${styles.radarPanel}`}><h2>Model Performance Radar</h2><div className={styles.radarContent}><svg viewBox="0 0 200 190" role="img" aria-label="Radar comparison of model metrics"><g className={styles.radarGrid}><polygon points="100,26 167,76 142,154 58,154 33,76" /><polygon points="100,45 151,83 132,142 68,142 49,83" /><polygon points="100,64 134,89 122,130 78,130 66,89" /><polygon points="100,83 117,95 112,118 88,118 83,95" /><path d="M100 26v128M33 76l109 78M167 76 58 154" /></g><polygon className={styles.radarOne} points="100,37 153,80 132,142 67,141 43,78" /><polygon className={styles.radarTwo} points="100,43 145,82 135,140 65,145 49,80" /><g className={styles.radarDots}><circle cx="100" cy="37" r="3" /><circle cx="153" cy="80" r="3" /><circle cx="132" cy="142" r="3" /><circle cx="67" cy="141" r="3" /><circle cx="43" cy="78" r="3" /></g></svg><span className={styles.radarTop}>Accuracy</span><span className={styles.radarRight}>Precision</span><span className={styles.radarBottom}>Recall</span><span className={styles.radarLeft}>F1 Score</span><div className={styles.radarLegend}><span><i />Random Forest<br />(StandardScaler)</span><span><i />XGBoost<br />(MinMaxScaler)</span><span><i />Logistic Regression<br />(StandardScaler)</span></div></div></article>;
}
