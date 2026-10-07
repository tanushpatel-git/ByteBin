export type Metric = "Accuracy" | "Precision" | "Recall" | "F1 Score";
export type Scale = "All" | "No Scaling" | "MinMaxScaler" | "StandardScaler";

export type ModelResult = {
  name: string;
  scaling: boolean;
  scaler: string;
  accuracy: number;
  precision: number;
  recall: number;
  f1: number;
  note?: string;
  type: "Classification" | "Regression";
};

export const results: ModelResult[] = [
  { name: "Random Forest", scaling: true, scaler: "StandardScaler", accuracy: .97, precision: .96, recall: .94, f1: .96, note: "Best overall", type: "Classification" },
  { name: "XGBoost", scaling: true, scaler: "MinMaxScaler", accuracy: .96, precision: .95, recall: .93, f1: .95, type: "Classification" },
  { name: "Logistic Regression", scaling: true, scaler: "StandardScaler", accuracy: .94, precision: .92, recall: .91, f1: .92, type: "Classification" },
  { name: "SVM", scaling: true, scaler: "MinMaxScaler", accuracy: .91, precision: .88, recall: .87, f1: .88, type: "Classification" },
  { name: "KNN", scaling: false, scaler: "—", accuracy: .86, precision: .82, recall: .80, f1: .81, note: "Better without scaling", type: "Classification" },
  { name: "Gradient Boosting", scaling: true, scaler: "StandardScaler", accuracy: .93, precision: .90, recall: .88, f1: .89, type: "Classification" },
  { name: "Linear Regression", scaling: true, scaler: "StandardScaler", accuracy: .89, precision: .87, recall: .85, f1: .86, type: "Regression" },
  { name: "Ridge Regression", scaling: false, scaler: "—", accuracy: .88, precision: .86, recall: .84, f1: .85, type: "Regression" },
];
