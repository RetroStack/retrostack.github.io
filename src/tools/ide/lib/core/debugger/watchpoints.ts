export interface Watchpoint {
  id: string;
  address: number;
  size: number;
  type: "read" | "write" | "readwrite";
  enabled: boolean;
}
