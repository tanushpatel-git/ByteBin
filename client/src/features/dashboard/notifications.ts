export type Notification = {
  id: string;
  title: string;
  message: string;
  source: "ByteBin" | "User";
  createdAt: string;
  read: boolean;
};

export const initialNotifications: Notification[] = [
  {
    id: "n1",
    title: "Welcome to ByteBin",
    message: "Your dashboard is ready. Explore Git Control and Commit Finding to get started.",
    source: "ByteBin",
    createdAt: "2026-11-07T09:00:00Z",
    read: false,
  },
  {
    id: "n2",
    title: "New commit indexed",
    message: "ByteBin indexed 42 new commits in your connected repository.",
    source: "ByteBin",
    createdAt: "2026-11-06T14:20:00Z",
    read: false,
  },
  {
    id: "n3",
    title: "Shared by Amaan",
    message: "Amaan shared a repository analysis with you.",
    source: "User",
    createdAt: "2026-11-05T11:10:00Z",
    read: true,
  },
  {
    id: "n4",
    title: "Model comparison complete",
    message: "Your model comparison run finished with 16 results.",
    source: "ByteBin",
    createdAt: "2026-11-04T08:45:00Z",
    read: true,
  },
];
